import { coreSourcebookId } from "@/rules-engine/sourcebooks";
import { validSourcebooks } from "@/lib/sourcebooks";
import { coreCombatActions } from "@/rules-engine/core-combat";
import { grantedItems } from "@/features/character-sheet/equipment-service";
import { togashiId } from "@/rules-engine/tattoos";
import { kihoRulesSchema } from "@/rules-engine/kihos";
import { randomUUID } from "node:crypto";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { CharacterTraitKind } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { evaluateTraitPrice } from "@/rules-engine/creation/catalog-rules";
import {
  startingSpellsSchema,
  traitChoicesSchema,
  traitEffectsSchema,
  traitPricingSchema,
} from "@/rules-engine/creation/catalog-schemas";
import type { Source } from "@/rules-engine/creation/character-catalog";
import { evaluateCreation, getTrainingKey } from "@/rules-engine/creation/character-rules";
import {
  emptyDraft,
  saveRequestSchema,
  storedDraftSchema,
  traitValuesSchema,
} from "@/rules-engine/creation/character-schema";
import { evaluateOrigin } from "@/rules-engine/creation/origin-rules";
import { getSkillBaseRolls } from "@/rules-engine/creation/skill-rules";
import { traitEffectsOf } from "@/rules-engine/creation/trait-effects";
import { rankCorrectionsSchema } from "@/rules-engine/progression/sheet-training";
import {
  getSchoolAffinityChoice,
  resolveSpellAffinity,
  schoolAffinitySchema,
} from "@/rules-engine/spell-rules";
import { rankSpellSchema } from "@/rules-engine/progression/rank-spells";
import {
  withAutomaticTechniques,
  learnedTechniqueSchema,
} from "@/rules-engine/progression/techniques";
import { loadTechniqueCatalog } from "@/features/character-sheet/technique-catalog";
import {
  currentTraining,
  pendingSchoolTransition,
} from "@/features/character-progression/school-service";
import {
  loadTattooCatalog,
  loadCreationCatalog,
  loadOriginCatalog,
  source as printedSourceReference,
  startingTechniqueWhere,
} from "./catalog-service";
import { spentExperience } from "./experience";

export function remainingExperience(
  entries: readonly { phase: "CREATION" | "CAMPAIGN"; amount: number }[],
  snapshot: unknown,
) {
  // Finalized characters always have a creation ledger. Older snapshots may only hold its balance.
  const legacy = z.object({ summary: z.object({ remaining: z.int() }) });
  const startingXp = entries.some(({ phase }) => phase === "CREATION")
    ? 0
    : (legacy.safeParse(snapshot).data?.summary.remaining ?? 0);
  return entries.reduce((total, { amount }) => total + amount, startingXp);
}

const recordedTraitSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  kind: z.enum(CharacterTraitKind),
  points: z.int().nonnegative(),
  variant: z.string().optional(),
  acquisitionNote: z.string().optional(),
});

const summarySchema = z.strictObject({
  attributes: z.record(z.string(), z.int()),
  rings: z.record(z.string(), z.int()),
  insight: z.int(),
  insightRank: z.int(),
  remaining: z.int(),
  skills: z.array(z.object({ name: z.string(), rank: z.int(), emphases: z.array(z.string()) })),
  techniques: z.array(z.string()),
  traits: z.union([z.array(recordedTraitSchema), z.array(z.string())]),
  spells: z.array(z.string()),
  katas: z.array(z.string()),
});

export const finalSnapshotSchema = z.strictObject({
  draft: storedDraftSchema,
  summary: summarySchema,
  rankCorrections: rankCorrectionsSchema.optional(),
  rankSpells: z.array(rankSpellSchema).optional(),
  freeTechniqueIds: z.array(z.string().min(1)).optional(),
  learnedTechniques: z.array(learnedTechniqueSchema).optional(),
  chooseStartingSpells: z.literal(true).optional(),
  sources: z.array(
    z.object({
      name: z.string(),
      sourcebook: z.string(),
      page: z.int(),
      endPage: z.int().optional(),
    }),
  ),
});

type SaveRequest = z.infer<typeof saveRequestSchema>;
type StoredDraftChoices = z.infer<typeof storedDraftSchema>["choices"];
type Evaluation = ReturnType<typeof evaluateCreation>;

export async function listCharacters(ownerId: string) {
  return prisma.character.findMany({
    where: { ownerId },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      updatedAt: true,
      finalizedAt: true,
      affiliation: { select: { name: true, slug: true, primaryColor: true } },
      initialSchool: { select: { name: true } },
    },
  });
}

export async function readDraft(ownerId: string, id: string) {
  const character = await prisma.character.findFirst({
    where: { id, ownerId, finalizedAt: null },
    select: {
      id: true,
      name: true,
      notes: true,
      settingYear: true,
      campaignId: true,
      affiliationId: true,
      familyProfileId: true,
      initialSchoolId: true,
      updatedAt: true,
      rulesSnapshot: { select: { data: true } },
    },
  });
  if (!character) return null;
  const snapshot = character.rulesSnapshot
    ? storedDraftSchema.parse(character.rulesSnapshot.data)
    : null;
  // Drafts that predate this form may have only the relational origin fields.
  return {
    id: character.id,
    revision: character.updatedAt.toISOString(),
    draft: snapshot?.choices ?? {
      ...emptyDraft,
      name: character.name ?? "",
      notes: character.notes ?? "",
      settingYear: character.settingYear?.toString() ?? "",
      affiliationId: character.affiliationId ?? "",
      familyProfileId: character.familyProfileId ?? "",
      schoolId: character.initialSchoolId ?? "",
      campaignId: character.campaignId ?? "",
    },
  };
}

const entryFields = {
  id: true,
  name: true,
  description: true,
  sourcebook: { select: { name: true } },
} as const;

const paginatedEntryFields = {
  ...entryFields,
  sourcePageStart: true,
  sourcePageEnd: true,
} as const;

const sheetSchoolFields = {
  ...paginatedEntryFields,
  sourcebookId: true,
  slug: true,
  types: true,
  additionalOptions: true,
  affinityDeficiency: true,
  startingSpells: true,
  affiliations: { where: { kind: "LISTED" }, select: { affiliationId: true } },
  techniques: {
    where: startingTechniqueWhere,
    select: { ...entryFields, sourcePage: true, sourcebookId: true },
  },
} as const;

type CatalogEntry = {
  id: string;
  name: string;
  description: string;
  sourcebook: { name: string } | null;
};

export type CharacterEntryReference = { description: string; source?: Source };

function referenceIndex<T extends CatalogEntry, R extends CharacterEntryReference>(
  entries: T[],
  toReference: (entry: T) => R,
) {
  // Snapshots store names. Only attach text when the character's own relations
  // identify a unique catalog entry with that name.
  const byName = new Map<string, T[]>();
  for (const entry of new Map(entries.map((row) => [row.id, row])).values()) {
    const matches = byName.get(entry.name) ?? [];
    matches.push(entry);
    byName.set(entry.name, matches);
  }
  const references = new Map<string, R>();
  for (const [name, [entry, ...otherMatches]] of byName) {
    if (entry && otherMatches.length === 0) {
      references.set(name, toReference(entry));
    }
  }
  return references;
}

function traitVariant(
  pricing: z.infer<typeof traitPricingSchema> | null | undefined,
  definitions: z.infer<typeof traitChoicesSchema> | null | undefined,
  choices: z.infer<typeof traitValuesSchema>,
) {
  const basis = pricing?.basis;
  const labels =
    basis?.kind === "SUM"
      ? basis.parameters.flatMap(({ key }) => {
          const definition = definitions?.find((choice) => choice.key === key);
          const option =
            definition?.kind === "OPTIONS"
              ? definition.options.find(({ key: value }) => value === choices[key])
              : undefined;
          return option ? [option.label] : [];
        })
      : [];
  const share = pricing?.share && choices[pricing.share.key];
  if (typeof share === "number") labels.push(`Part personnelle · ${share} points`);
  for (const definition of definitions ?? []) {
    if (basis?.kind === "SUM" && basis.parameters.some(({ key }) => key === definition.key))
      continue;
    if (
      "when" in definition &&
      definition.when &&
      choices[definition.when.key] !== definition.when.value
    )
      continue;
    const value = choices[definition.key];
    if (typeof value !== "string" || !value) continue;
    if (definition.kind === "OPTIONS") {
      const label = definition.options.find(({ key }) => key === value)?.label;
      if (label) labels.push(label);
    } else if (definition.kind === "RING") {
      const labelsByRing: Record<string, string> = {
        AIR: "Air",
        EARTH: "Terre",
        FIRE: "Feu",
        WATER: "Eau",
        VOID: "Vide",
      };
      if (labelsByRing[value]) labels.push(labelsByRing[value]);
    } else if ("label" in definition && definition.label) {
      labels.push(`${definition.label} · ${value}`);
    }
  }
  if (basis?.kind === "PER_RANK" && typeof choices[basis.key] === "number")
    labels.push(`Rang ${choices[basis.key]}`);
  if (basis?.kind === "RANGE" && basis.label && typeof choices[basis.key] === "number")
    labels.push(`${basis.label} · ${choices[basis.key]}`);
  const extra = pricing?.extra;
  const quantity = extra && choices[extra.key];
  if (extra && typeof quantity === "number" && quantity > 0)
    labels.push(`${extra.label} · ${quantity}`);
  return labels.length ? labels.join(" · ") : undefined;
}

function paginatedReference(
  entry: { description: string } & Parameters<typeof printedSourceReference>[0],
) {
  return { description: entry.description, source: printedSourceReference(entry) };
}

export async function readCharacter(
  ownerId: string,
  id: string,
  db: Prisma.TransactionClient = prisma,
) {
  const character = await db.character.findFirst({
    where: { id, ownerId, finalizedAt: { not: null } },
    select: {
      name: true,
      notes: true,
      questionAnswers: { select: { questionPosition: true, text: true } },
      honor: true,
      glory: true,
      infamy: true,
      taint: true,
      status: true,
      wounds: true,
      woundMultiplier: true,
      allowOptionalKihos: true,
      allowFreeAdditions: true,
      allowedSourcebookIds: true,
      campaign: { select: { woundMultiplier: true } },
      voidPoints: true,
      currentInitiative: true,
      updatedAt: true,
      finalizedAt: true,
      affiliation: {
        select: { name: true, slug: true, motto: true, description: true, summary: true },
      },
      familyProfile: {
        select: {
          slug: true,
          family: { select: { name: true } },
          description: true,
          sourcePage: true,
          sourcebook: { select: { name: true } },
        },
      },
      schoolSteps: {
        orderBy: { position: "desc" },
        select: {
          schoolRank: true,
          insightRank: true,
          school: { select: sheetSchoolFields },
        },
      },
      initialSchool: { select: sheetSchoolFields },
      skills: {
        select: {
          skill: { select: { ...paginatedEntryFields, category: true, usualAttributes: true } },
        },
      },
      traitSelections: {
        select: {
          choices: true,
          phase: true,
          acquisitionNote: true,
          experienceEntry: { select: { amount: true, refund: { select: { id: true } } } },
          trait: {
            select: {
              ...paginatedEntryFields,
              kind: true,
              basePoints: true,
              pricing: true,
              choices: true,
              slug: true,
              effects: true,
            },
          },
        },
      },
      experienceEntries: { select: { phase: true, kind: true, amount: true } },
      spells: {
        select: {
          spell: {
            select: {
              ...paginatedEntryFields,
              slug: true,
              rings: true,
              masteryLevel: true,
              tradition: true,
              keywords: true,
            },
          },
        },
      },
      spellSlotUses: { select: { ring: true, position: true }, orderBy: { position: "asc" } },
      tattoos: {
        select: { tattooId: true, schoolRank: true, origin: true, active: true, used: true },
      },
      kihos: {
        select: {
          origin: true,
          kihoId: true,
          insightRank: true,
          kiho: {
            select: {
              ...paginatedEntryFields,
              ring: true,
              type: true,
              masteryLevel: true,
              atemi: true,
              slug: true,
            },
          },
        },
      },
      katas: { select: { kata: { select: paginatedEntryFields } } },
      equipment: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          name: true,
          quantity: true,
          notes: true,
          equipped: true,
          equipmentId: true,
          custom: true,
        },
      },
      resources: { select: { name: true, amount: true } },
      rulesSnapshot: { select: { data: true } },
    },
  });
  if (!character) return null;
  const {
    initialSchool,
    schoolSteps,
    skills,
    traitSelections,
    experienceEntries,
    spells,
    spellSlotUses,
    tattoos,
    kihos,
    katas,
    resources,
    rulesSnapshot,
    ...identity
  } = character;
  const snapshot = finalSnapshotSchema.safeParse(rulesSnapshot?.data);
  const sources = snapshot.data?.sources ?? [];
  const summary = snapshot.data?.summary;
  const skillReferences = referenceIndex(
    skills.map(({ skill }) => skill),
    (entry) => ({
      ...paginatedReference(entry),
      category: entry.category,
      usualAttributes: entry.usualAttributes,
    }),
  );
  const activeTraits = traitSelections.filter(({ experienceEntry }) => !experienceEntry?.refund);
  const selectedEffects = traitEffectsOf(
    activeTraits.map(({ trait, choices }) => ({
      trait: {
        slug: trait.slug,
        effects: traitEffectsSchema.nullable().safeParse(trait.effects).data ?? undefined,
      },
      choices: traitValuesSchema.safeParse(choices ?? {}).data ?? {},
    })),
  );
  const current = summary && (await currentTraining(db, id, rulesSnapshot?.data));
  const effectiveAttributes = { ...summary?.attributes, ...current?.scores };
  for (const attribute of selectedEffects.weaknesses) {
    if (effectiveAttributes[attribute] !== undefined) effectiveAttributes[attribute]--;
  }
  const steps = schoolSteps.length
    ? schoolSteps
    : initialSchool
      ? [{ school: initialSchool, schoolRank: 1, insightRank: 1 }]
      : [];
  const pending = steps.length ? await pendingSchoolTransition(db, id) : null;
  const freeTechniqueIds = snapshot.data?.freeTechniqueIds ?? [];
  const techniqueTraining = {
    learned: snapshot.data?.learnedTechniques ?? [],
    catalog:
      current && steps.length
        ? (
            await loadTechniqueCatalog(
              db,
              steps,
              pending?.nextInsightRank,
              character.affiliation?.slug,
              character.allowedSourcebookIds,
            )
          ).filter((t) => !freeTechniqueIds.includes(t.id))
        : [],
  };
  // Materialize implicit grants on older sheets so a later rank loss can retain them.
  techniqueTraining.learned = withAutomaticTechniques(techniqueTraining, current?.insightRank ?? 1);
  const schoolStep = schoolSteps[0];
  const activeSchool = schoolStep?.school ?? initialSchool;
  const isShugenja = activeSchool?.types.includes("SHUGENJA");
  function affinityFor(activeSchool: typeof initialSchool | undefined) {
    const affinityChoice = getSchoolAffinityChoice(activeSchool?.slug);
    const affinityData = schoolAffinitySchema.safeParse(activeSchool?.affinityDeficiency).data;
    return resolveSpellAffinity(
      {
        affinityChoice,
        affinity:
          affinityData?.affinity ?? (activeSchool?.affinityDeficiency == null ? null : undefined),
        deficiency:
          affinityData?.deficiency ??
          (activeSchool?.affinityDeficiency == null || affinityChoice === "ANY" ? null : undefined),
      },
      activeSchool?.id === initialSchool?.id ? snapshot.data?.draft.choices.affinity : undefined,
    );
  }
  const spellAffinity = affinityFor(activeSchool);
  const spellSteps = steps.flatMap(({ school, schoolRank, insightRank }, index) =>
    school.types.includes("SHUGENJA") && schoolRank != null && insightRank != null
      ? [
          {
            schoolRank,
            insightRank,
            until: index ? steps[index - 1].insightRank : pending?.nextInsightRank,
            affinity: affinityFor(school),
          },
        ]
      : [],
  );
  const startingSpellRules =
    snapshot.data?.chooseStartingSpells && initialSchool?.types.includes("SHUGENJA")
      ? startingSpellsSchema.safeParse(initialSchool.startingSpells).data
      : undefined;
  const startingSpellAffinity = schoolAffinitySchema.safeParse(
    initialSchool?.affinityDeficiency,
  ).data;
  const spellNames = new Set(spells.map(({ spell }) => spell.name));
  const freeTechniques = freeTechniqueIds.length
    ? await db.technique.findMany({
        where: { id: { in: freeTechniqueIds } },
        select: { ...entryFields, sourcePage: true, sourcebookId: true },
      })
    : [];
  const techniqueRows = [
    ...freeTechniques,
    ...[initialSchool, ...schoolSteps.map(({ school }) => school)].flatMap(
      (school) =>
        school?.techniques.filter((technique) =>
          character.allowedSourcebookIds.includes(technique.sourcebookId ?? school.sourcebookId),
        ) ?? [],
    ),
  ];
  const visibleSkills =
    summary && current
      ? [
          ...current.acquired
            .filter(({ rank }) => rank > 0)
            .map(
              ({
                id,
                name,
                rank,
                schoolSkill,
                selectedEmphases,
                availableEmphases,
                emphasisMode,
              }) => ({
                id,
                name,
                rank,
                schoolSkill,
                emphases: selectedEmphases,
                availableEmphases,
                openEmphasis: emphasisMode === "OPEN",
              }),
            ),
          ...summary.skills
            .filter(({ name }) => !current.acquired.some((skill) => skill.name === name))
            .map((skill) => ({
              ...skill,
              id: null,
              schoolSkill: false,
              availableEmphases: [],
              openEmphasis: false,
            })),
        ].sort(
          (a, b) =>
            Number(b.schoolSkill) - Number(a.schoolSkill) || a.name.localeCompare(b.name, "fr"),
        )
      : (summary?.skills ?? []).map((skill) => ({
          ...skill,
          id: null,
          schoolSkill: false,
          availableEmphases: [],
          openEmphasis: false,
        }));
  const recordedTraits = summary?.traits.filter((trait) => typeof trait !== "string");
  const selectedTraitsById = new Map(traitSelections.map(({ trait }) => [trait.id, trait]));
  const campaignTraits = traitSelections
    .filter(({ phase }) => phase === "CAMPAIGN")
    .map(({ trait, choices, experienceEntry, acquisitionNote }) => ({
      id: trait.id,
      name: trait.name,
      kind: trait.kind,
      reference: paginatedReference(trait),
      points: Math.abs(experienceEntry?.amount ?? 0),
      acquisitionNote,
      variant: traitVariant(
        traitPricingSchema.nullable().safeParse(trait.pricing).data,
        traitChoicesSchema.nullable().safeParse(trait.choices).data,
        traitValuesSchema.safeParse(choices ?? {}).data ?? {},
      ),
    }));
  const traits = recordedTraits?.length
    ? recordedTraits.map((trait) => {
        const catalogEntry = selectedTraitsById.get(trait.id);
        return {
          ...trait,
          reference: catalogEntry && paginatedReference(catalogEntry),
          acquisitionNote: trait.acquisitionNote ?? null,
        };
      })
    : traitSelections
        .filter(({ phase }) => phase === "CREATION")
        .map(({ trait, choices, experienceEntry, acquisitionNote }) => {
          const reference = paginatedReference(trait);
          const entry = {
            id: trait.id,
            name: trait.name,
            kind: trait.kind,
            reference,
            acquisitionNote,
            variant: undefined,
          };
          // Older snapshots only contain names. Purchases have a ledger entry,
          // while the per-disadvantage value comes from its saved creation choices.
          if (experienceEntry) {
            return { ...entry, points: Math.abs(experienceEntry.amount) };
          }
          const selection = traitValuesSchema.safeParse(choices ?? {});
          const pricing = traitPricingSchema.nullable().safeParse(trait.pricing);
          if (!selection.success || !pricing.success) return { ...entry, points: null };
          const price = evaluateTraitPrice(
            { basePoints: trait.basePoints, pricing: pricing.data },
            {
              choices: selection.data,
              affiliationSlugs: character.affiliation ? [character.affiliation.slug] : [],
              familyProfileSlug: character.familyProfile?.slug,
              schoolTypes: initialSchool?.types ?? [],
              statusRank: character.status?.toNumber(),
            },
          );
          return { ...entry, points: price.status === "PRICED" ? price.points : null };
        });
  return {
    ...identity,
    techniqueTraining,
    kihos: kihos.map(({ kiho }) => ({ ...kiho, ...paginatedReference(kiho) })),
    tattooTraining: {
      known: tattoos,
      catalog:
        tattoos.length || steps.some((s) => s.school.id === togashiId)
          ? await loadTattooCatalog(
              db,
              character.allowedSourcebookIds,
              tattoos.map(({ tattooId }) => tattooId),
            )
          : [],
      steps: steps.flatMap(({ school, schoolRank, insightRank }, i) =>
        school.id === togashiId
          ? [
              {
                schoolRank,
                insightRank,
                until: i ? steps[i - 1].insightRank : pending?.nextInsightRank,
              },
            ]
          : [],
      ),
    },
    kihoTraining: {
      optional: character.allowOptionalKihos,
      friend: selectedEffects.kihoRate,
      known: kihos.map(({ kiho, ...entry }) => ({ ...entry, ring: kiho.ring })),
      steps: steps.map(({ school, schoolRank, insightRank }, index) => ({
        school: {
          id: school.id,
          slug: school.slug,
          types: school.types,
          kihoRules: kihoRulesSchema.nullish().parse(school.additionalOptions)?.kiho,
        },
        schoolRank,
        insightRank,
        until: index ? steps[index - 1].insightRank : pending?.nextInsightRank,
      })),
    },
    rankSpellTraining:
      spellSteps.length && snapshot.data
        ? {
            steps: spellSteps,
            learned: snapshot.data.rankSpells ?? [],
            traits: traitSelections.map(({ trait }) => trait.slug),
            known: spells.map(({ spell }) => spell.slug),
          }
        : undefined,
    resources: resources.map(({ name, amount }) => ({ name, amount: amount.toString() })),
    draftTraining: current && {
      attributes: current.attributes,
      skills: current.acquired,
      unresolvedSkills: visibleSkills.filter(({ id }) => id === null),
    },
    rankPricingTraits: activeTraits.map(({ trait, choices }) => ({
      trait: { slug: trait.slug },
      choices: traitValuesSchema.safeParse(choices ?? {}).data ?? {},
    })),
    effectiveAttributes,
    weaknesses: selectedEffects.weaknesses,
    combatActions: coreCombatActions(
      [
        ...techniqueRows.map((t) => t.id),
        ...techniqueTraining.learned.map((t) => t.id),
        ...activeTraits.map((t) => t.trait.id),
        ...spells.map((s) => s.spell.id),
        ...kihos.map((k) => k.kihoId),
        ...katas.map((k) => k.kata.id),
        ...tattoos.map((t) => t.tattooId),
      ],
      activeTraits.map(({ trait, choices }) => ({
        id: trait.id,
        choices: traitValuesSchema.safeParse(choices ?? {}).data ?? {},
      })),
    ),
    startingTechniqueIds: techniqueRows.map(({ id }) => id),
    kataIds: katas.map(({ kata }) => kata.id),
    traitSlugs: activeTraits.map(({ trait }) => trait.slug),
    betrothed: selectedEffects.betrothed,
    schoolHistory: steps.map(({ school, schoolRank, insightRank }, index) => ({
      id: school.id,
      name: school.name,
      reference: paginatedReference(school),
      schoolRank,
      insightRank,
      until: index ? steps[index - 1].insightRank : pending?.nextInsightRank,
    })),
    kataTraining:
      initialSchool?.types.includes("BUSHI") && activeSchool?.id === initialSchool.id
        ? {
            schoolId: initialSchool.id,
            schoolTypes: initialSchool.types,
            schoolClanId:
              initialSchool.affiliations.length === 1
                ? initialSchool.affiliations[0].affiliationId
                : undefined,
            affiliationSlugs: character.affiliation ? [character.affiliation.slug] : [],
            selectedTraitSlugs: traitSelections.map(({ trait }) => trait.slug),
            knownIds: katas.map(({ kata }) => kata.id),
          }
        : undefined,
    startingSpells:
      startingSpellRules && snapshot.data && initialSchool
        ? {
            school: {
              spellRules: startingSpellRules,
              types: initialSchool.types,
              affinity: startingSpellAffinity?.affinity ?? null,
              deficiency: startingSpellAffinity?.deficiency ?? null,
              affinityChoice: getSchoolAffinityChoice(initialSchool.slug),
            },
            choices: snapshot.data.draft.choices.spells,
            affinity: snapshot.data.draft.choices.affinity,
            traitSlugs: traitSelections.map(({ trait }) => trait.slug),
          }
        : undefined,
    spellTraining: isShugenja
      ? {
          affinity: spellAffinity,
          step: schoolStep
            ? { schoolRank: schoolStep.schoolRank, insightRank: schoolStep.insightRank }
            : { schoolRank: 1, insightRank: 1 },
        }
      : null,
    canUseSpellSlots: Boolean(
      isShugenja ||
      initialSchool?.types.includes("SHUGENJA") ||
      spells.length ||
      summary?.spells.length,
    ),
    spellSlotUses,
    spells: spells.map(({ spell }) => ({
      id: spell.id,
      slug: spell.slug,
      name: spell.name,
      rings: spell.rings,
      masteryLevel: spell.masteryLevel,
      tradition: spell.tradition,
      keywords: spell.keywords,
      reference: paginatedReference(spell),
    })),
    unresolvedSpells: (summary?.spells ?? [])
      .filter((name) => !spellNames.has(name))
      .map((name) => ({
        name,
        reference: { description: "", source: sources.find((row) => row.name === name) },
      })),
    remainingXp: remainingExperience(experienceEntries, rulesSnapshot?.data),
    spentXp: spentExperience(experienceEntries),
    traitPriceContext: {
      affiliationSlugs: character.affiliation ? [character.affiliation.slug] : [],
      familyProfileSlug: character.familyProfile?.slug,
      schoolTypes: schoolSteps[0]?.school.types ?? initialSchool?.types ?? [],
      statusRank: character.status === null ? undefined : Math.floor(character.status.toNumber()),
    },
    initialSchool: initialSchool && { name: initialSchool.name },
    summary: summary && {
      ...summary,
      katas: [...new Set([...summary.katas, ...katas.map(({ kata }) => kata.name)])],
      attributes: current?.scores ?? summary.attributes,
      rings: current?.rings ?? summary.rings,
      insight: current?.insight ?? summary.insight,
      insightRank: current?.insightRank ?? summary.insightRank,
      techniques: [...new Set([...summary.techniques, ...techniqueRows.map(({ name }) => name)])],
      skills: visibleSkills.map((skill) => ({
        ...skill,
        category: skillReferences.get(skill.name)?.category ?? null,
        rolls: getSkillBaseRolls(
          skillReferences.get(skill.name)?.usualAttributes ?? [],
          effectiveAttributes,
          skill.rank,
        ),
      })),
    },
    traits: [...traits, ...campaignTraits],
    disadvantageCredit: experienceEntries
      .filter(({ phase, kind }) => phase === "CREATION" && kind === "DISADVANTAGE_CREDIT")
      .reduce((total, { amount }) => total + amount, 0),
    sources: [
      ...sources,
      ...kihos
        .filter(({ origin }) => origin === "RANK" || origin === "PURCHASE")
        .flatMap(({ kiho }) =>
          sources.some((s) => s.name === kiho.name)
            ? []
            : [{ name: kiho.name, ...printedSourceReference(kiho) }],
        ),
    ],
    references: {
      skills: skillReferences,
      techniques: referenceIndex(techniqueRows, (entry) => ({
        description: entry.description,
        source:
          entry.sourcebook && entry.sourcePage
            ? { sourcebook: entry.sourcebook.name, page: entry.sourcePage }
            : sources.find((source) => source.name === entry.name),
      })),
      katas: referenceIndex(
        katas.map(({ kata }) => kata),
        paginatedReference,
      ),
    },
  };
}

function buildFinalData(
  result: Evaluation,
  catalog: NonNullable<Awaited<ReturnType<typeof loadCreationCatalog>>>,
  draft: z.infer<typeof storedDraftSchema>,
) {
  const summary: z.infer<typeof summarySchema> = {
    attributes: result.attributes,
    rings: result.rings,
    insight: result.insight,
    insightRank: result.insightRank,
    remaining: result.remaining,
    skills: result.acquired.map(({ skill, rank, emphasisIds }) => ({
      name: skill.name,
      rank,
      emphases: skill.emphases.filter(({ id }) => emphasisIds.includes(id)).map(({ name }) => name),
    })),
    techniques: catalog.school?.techniques.map(({ name }) => name) ?? [],
    traits: result.pricedTraits.map(({ trait, choices, points, acquisitionNote }) => {
      const { id, name, kind } = trait;
      const variant = traitVariant(trait.pricing, trait.choices, choices);
      return {
        id,
        name,
        kind,
        points,
        ...(variant ? { variant } : {}),
        ...(acquisitionNote ? { acquisitionNote } : {}),
      };
    }),
    spells: result.spells.map(({ name }) => name),
    katas: result.katas.map(({ name }) => name),
  };
  const sources = [
    ...(result.origin.family ? [result.origin.family] : []),
    ...(catalog.school ? [catalog.school, ...catalog.school.techniques] : []),
    ...result.pricedTraits.map(({ trait }) => trait),
    ...result.spells,
    ...result.kihos.added.map(({ kiho }) => kiho),
    ...result.katas,
  ].map(({ name, source }) => ({ name, ...source }));
  return finalSnapshotSchema.parse({
    draft,
    summary,
    sources,
    chooseStartingSpells: catalog.school?.types.includes("SHUGENJA") ? true : undefined,
  });
}

async function writeFinalizedCharacter(
  tx: Prisma.TransactionClient,
  characterId: string,
  result: Evaluation,
  choices: StoredDraftChoices,
) {
  const entries: Prisma.CharacterExperienceEntryCreateManyInput[] = [];
  function recordExperience(
    kind: "INITIAL_BUDGET" | "DISADVANTAGE_CREDIT" | "PURCHASE",
    amount: number,
    reason: string,
  ) {
    const id = randomUUID();
    entries.push({ id, characterId, phase: "CREATION", kind, amount, reason });
    return id;
  }
  recordExperience("INITIAL_BUDGET", result.initialBudget, "Budget initial");
  if (result.disadvantageCredit)
    recordExperience("DISADVANTAGE_CREDIT", result.disadvantageCredit, "Désavantages de création");

  const newRanks = result.skillPurchases.map(({ skillId, fromRank, toRank, cost }) => ({
    characterId,
    skillId,
    fromRank,
    toRank,
    experienceEntryId: recordExperience(
      "PURCHASE",
      -cost,
      result.acquired.find(({ skill }) => skill.id === skillId)?.skill.name ?? skillId,
    ),
  }));
  const newEmphases = result.acquired.flatMap(({ skill, emphasisIds }) =>
    emphasisIds.map((emphasisId) => {
      const purchase = result.emphasisPurchases.find((entry) => entry.emphasisId === emphasisId);
      return {
        characterId,
        skillId: skill.id,
        emphasisId,
        experienceEntryId: purchase
          ? recordExperience("PURCHASE", -purchase.cost, "Spécialisation")
          : undefined,
      };
    }),
  );
  const newAttributes = result.attributePurchases.map(({ attribute, fromRank, toRank, cost }) => ({
    characterId,
    attribute,
    fromRank,
    toRank,
    experienceEntryId: recordExperience("PURCHASE", -cost, attribute),
  }));
  const newTraits = result.pricedTraits.map(
    ({ trait, choices: values, points, acquisitionNote }) => ({
      characterId,
      traitId: trait.id,
      choices: values,
      acquisitionNote,
      experienceEntryId:
        trait.kind === "ADVANTAGE" ? recordExperience("PURCHASE", -points, trait.name) : undefined,
    }),
  );
  const newKihos = result.kihos.added.map(({ kiho, cost, ...grant }) => ({
    ...grant,
    characterId,
    kihoId: kiho.id,
    experienceEntryId: cost ? recordExperience("PURCHASE", -cost, kiho.name) : undefined,
  }));
  const newKatas = result.katas.map(({ id, masteryLevel, name }) => ({
    characterId,
    kataId: id,
    experienceEntryId: recordExperience("PURCHASE", -masteryLevel, name),
  }));

  await tx.characterExperienceEntry.createMany({ data: entries });
  await tx.characterSkill.createMany({
    data: result.acquired.map(({ skill }) => ({ characterId, skillId: skill.id })),
  });
  await tx.characterSkillPurchase.createMany({ data: newRanks });
  await tx.characterSkillEmphasis.createMany({ data: newEmphases });
  await tx.characterAttributePurchase.createMany({ data: newAttributes });
  await tx.characterTraitSelection.createMany({ data: newTraits });
  if (result.tattoos.added.length)
    await tx.characterTattoo.createMany({
      data: result.tattoos.added.map(({ id, schoolRank }) => ({
        characterId,
        tattooId: id,
        origin: "SCHOOL",
        schoolRank,
      })),
    });
  if (newKihos.length) await tx.characterKiho.createMany({ data: newKihos });
  await tx.characterKata.createMany({ data: newKatas });

  const schoolId = result.origin.school?.id;
  await tx.character.update({
    where: { id: characterId },
    data: {
      honor: result.honor,
      status: result.status,
      glory: result.glory,
      infamy: result.infamy,
      taint: result.taint,
      voidPoints: result.rings.VOID,
      wounds: 0,
      schoolSteps: schoolId
        ? { create: { position: 0, schoolId, schoolRank: 1, insightRank: 1 } }
        : undefined,
      creationChoices: schoolId
        ? {
            create: Object.entries(choices.schoolSkills)
              .filter(([, values]) => values.length > 0)
              .map(([position, values]) => ({
                origin: "SCHOOL",
                sourceKey: schoolId,
                groupKey: `skill-${position}`,
                selection: values,
              })),
          }
        : undefined,
      spells: { create: result.spells.map(({ id }) => ({ spellId: id })) },
      equipment: {
        create: await grantedItems(tx, result.items, choices.allowedSourcebookIds, {
          atCreation: true,
        }),
      },
      resources: {
        create: Object.entries(result.currency).map(([name, amount]) => ({ name, amount })),
      },
    },
  });
}

export async function saveCharacter(ownerId: string, request: SaveRequest) {
  const { id, revision, startingXp } = request;
  const previous = revision ? new Date(revision) : null;
  const stored = revision ? await readDraft(ownerId, id) : null;
  const conflict = {
    ok: false as const,
    issues: [
      "Cette création a déjà été enregistrée ou a changé. Retrouvez-la dans « Mes personnages ».",
    ],
  };
  if (revision && stored?.revision !== revision) return conflict;
  const draft = { ...emptyDraft, ...stored?.draft, ...request.draft };
  if (stored && getTrainingKey(stored.draft) !== getTrainingKey(draft)) draft.spells = {};

  const ids = draft.allowedSourcebookIds ?? [coreSourcebookId];
  if (!(await validSourcebooks(prisma, ids)))
    return { ok: false as const, issues: ["Vérifiez les sources autorisées."] };
  const origins = await loadOriginCatalog(ids);
  const origin = evaluateOrigin(origins, draft);
  const catalog = await loadCreationCatalog(origins, draft, { ids });
  if (!catalog) return { ok: false as const, issues: origin.issues };

  const references = {
    affiliationId: origins.affiliations.find((row) => row.id === draft.affiliationId)?.id ?? null,
    familyProfileId:
      origins.families.find(
        (row) => row.id === draft.familyProfileId && row.affiliationId === draft.affiliationId,
      )?.id ?? null,
    initialSchoolId: origins.schools.find((row) => row.id === draft.schoolId)?.id ?? null,
  };
  const agreement =
    origin.agreementKey && draft.agreement === origin.agreementKey ? origin.agreementKey : "";
  const updatedAt = new Date(Math.max(Date.now(), previous ? previous.getTime() + 1 : 0));

  return prisma.$transaction(async (tx) => {
    const campaign = draft.campaignId
      ? await tx.campaign.findUnique({
          where: { ownerId_id: { ownerId, id: draft.campaignId } },
          select: { disadvantageCreditLimit: true },
        })
      : null;
    if (draft.campaignId && !campaign)
      return { ok: false as const, issues: ["Cette campagne est indisponible."] };
    const result = evaluateCreation(origins, catalog, draft, campaign?.disadvantageCreditLimit, {
      startingXp,
      deferSpells: true,
    });
    if (result.issues.length) return { ok: false as const, issues: result.issues };

    const current = previous
      ? await tx.character.findFirst({
          where: { id, ownerId, finalizedAt: null, updatedAt: previous },
          select: { rulesSnapshot: { select: { data: true } } },
        })
      : null;
    if (previous && !current) return conflict;
    const oldSnapshot = storedDraftSchema.safeParse(current?.rulesSnapshot?.data).data;
    const recordedAt =
      oldSnapshot?.agreement?.key === agreement
        ? oldSnapshot.agreement.recordedAt
        : updatedAt.toISOString();
    const snapshot = storedDraftSchema.parse({
      version: 1,
      choices: { ...draft, agreement },
      agreement: agreement ? { key: agreement, recordedAt } : null,
    });
    const data = {
      ...references,
      campaignId: draft.campaignId || null,
      woundMultiplier: draft.woundMultiplier ?? null,
      allowOptionalKihos: draft.allowOptionalKihos ?? false,
      allowedSourcebookIds: ids,
      allowFreeAdditions: draft.allowFreeAdditions ?? false,
      name: draft.name || null,
      notes: draft.notes || null,
      settingYear: draft.settingYear ? Number(draft.settingYear) : null,
      finalizedAt: updatedAt,
      updatedAt,
    };
    if (previous) {
      const updated = await tx.character.updateMany({
        where: { id, ownerId, finalizedAt: null, updatedAt: previous },
        data,
      });
      if (updated.count !== 1) return conflict;
    } else {
      const created = await tx.character.createMany({
        data: { id, ownerId, ...data },
        skipDuplicates: true,
      });
      if (created.count !== 1) return conflict;
    }
    const finalData = buildFinalData(result, catalog, snapshot);
    await tx.characterRulesSnapshot.upsert({
      where: { characterId: id },
      create: { characterId: id, schemaVersion: 1, data: finalData },
      update: { schemaVersion: 1, data: finalData },
    });
    await writeFinalizedCharacter(tx, id, result, draft);
    return { ok: true as const, id };
  });
}
