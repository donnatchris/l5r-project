import { z } from "zod";

import { Attribute } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { loadSchoolSkills } from "@/lib/skill-catalog";
import { traitEffectsSchema } from "@/rules-engine/creation/catalog-schemas";
import { kihoRulesSchema } from "@/rules-engine/kihos";
import { getRings, startingAttributes } from "@/rules-engine/creation/character-rules";
import { traitValuesSchema } from "@/rules-engine/creation/character-schema";
import { matchesSkillFilter } from "@/rules-engine/creation/skill-rules";
import {
  schoolStartingSkillChoicesSchema,
  skillMasteryEffectsSchema,
} from "@/rules-engine/creation/skill-schemas";
import { traitEffectsOf } from "@/rules-engine/creation/trait-effects";
import { rankCorrectionsSchema, trainingRank } from "@/rules-engine/progression/sheet-training";
import {
  calculateInsight,
  canActivateSchoolTransition,
} from "@/rules-engine/progression/school-transition";

const startingRanks = z.object({
  summary: z.object({
    attributes: z.record(z.string(), z.int()).optional(),
    rings: z.record(z.string(), z.int()),
    skills: z.array(
      z.object({ name: z.string(), rank: z.int(), emphases: z.array(z.string()).optional() }),
    ),
  }),
  draft: z
    .object({ choices: z.object({ schoolSkills: z.record(z.string(), z.array(z.string())) }) })
    .optional(),
  rankCorrections: rankCorrectionsSchema.optional(),
});

const purchaseFields = {
  fromRank: true,
  toRank: true,
  experienceEntry: {
    select: { id: true, phase: true, amount: true, refund: { select: { id: true } } },
  },
} as const;

export const draftSkillFields = {
  id: true,
  name: true,
  slug: true,
  category: true,
  group: true,
  lowUse: true,
  emphasisMode: true,
  sourcebookId: true,
  usualAttributes: true,
  masteries: {
    select: { sourcebookId: true, rank: true, effects: true, description: true, sourcePage: true },
  },
  emphases: { orderBy: { name: "asc" }, select: { id: true, name: true, sourcebookId: true } },
} satisfies Prisma.SkillSelect;

export async function currentTraining(
  db: Prisma.TransactionClient,
  characterId: string,
  snapshot: unknown,
) {
  const saved = startingRanks.safeParse(snapshot).data;
  if (!saved) return null;
  const { summary, draft, rankCorrections } = saved;
  const character = await db.character.findUnique({
    where: { id: characterId },
    select: {
      allowedSourcebookIds: true,
      familyProfile: { select: { bonus: true } },
      initialSchool: {
        select: {
          additionalOptions: true,
          bonus: true,
          startingSkillChoices: true,
          skillGrants: { select: { position: true, skillId: true, rank: true } },
        },
      },
      creationChoices: {
        where: { origin: "SCHOOL" },
        select: { groupKey: true, selection: true },
      },
      traitSelections: {
        where: { phase: "CREATION" },
        select: { choices: true, trait: { select: { slug: true, effects: true } } },
      },
      skills: {
        select: {
          purchases: {
            orderBy: [{ experienceEntry: { recordedAt: "asc" } }, { toRank: "asc" }, { id: "asc" }],
            select: purchaseFields,
          },
          emphases: {
            where: { OR: [{ experienceEntryId: null }, { experienceEntry: { refund: null } }] },
            select: { customName: true, emphasis: { select: { name: true } } },
          },
          skill: { select: draftSkillFields },
        },
      },
      attributePurchases: {
        orderBy: [{ experienceEntry: { recordedAt: "asc" } }, { toRank: "asc" }, { id: "asc" }],
        select: { attribute: true, ...purchaseFields },
      },
    },
  });
  if (!character) return null;

  const schoolRanks = new Map<string, number>();
  const school = character.initialSchool;
  const choices =
    schoolStartingSkillChoicesSchema.safeParse(school?.startingSkillChoices ?? []).data ?? [];
  function grantSchoolRank(id: string, rank: number) {
    schoolRanks.set(id, Math.max(schoolRanks.get(id) ?? 0, rank));
  }
  for (const grant of school?.skillGrants ?? []) {
    if (!choices.some(({ position, kind }) => position === grant.position && kind !== "EMPHASIS"))
      grantSchoolRank(grant.skillId, grant.rank);
  }
  for (const choice of choices) {
    if (choice.kind !== "FILTER") continue;
    const savedChoice = character.creationChoices.find(
      ({ groupKey }) => groupKey === `skill-${choice.position}`,
    );
    const selected =
      z.array(z.string()).safeParse(savedChoice?.selection).data ??
      draft?.choices.schoolSkills[choice.position] ??
      [];
    for (const id of selected) grantSchoolRank(id, choice.rank);
  }
  const { freeSkills } = traitEffectsOf(
    character.traitSelections.map(({ trait, choices }) => ({
      trait: {
        slug: trait.slug,
        effects: traitEffectsSchema.nullable().safeParse(trait.effects).data ?? undefined,
      },
      choices: traitValuesSchema.safeParse(choices ?? {}).data ?? {},
    })),
  );

  const knownNames = new Set(character.skills.map(({ skill }) => skill.name));
  const missingNames = summary.skills
    .map(({ name }) => name)
    .filter((name) => !knownNames.has(name));
  const catalogMatches = missingNames.length
    ? await db.skill.findMany({
        where: {
          sourcebookId: { in: character.allowedSourcebookIds },
          name: { in: missingNames },
          supersededById: null,
        },
        orderBy: [{ sourcebook: { isCore: "desc" } }, { id: "asc" }],
        select: draftSkillFields,
      })
    : [];
  const matchedNames = new Set(knownNames);
  const rows = [...character.skills];
  for (const skill of catalogMatches) {
    if (matchedNames.has(skill.name)) continue;
    matchedNames.add(skill.name);
    rows.push({ skill, purchases: [], emphases: [] });
  }

  const allowed = ({ sourcebookId }: { sourcebookId: string }) =>
    character.allowedSourcebookIds.includes(sourcebookId);
  const acquired = rows.map(({ skill, purchases, emphases }) => {
    const starting = summary.skills.find(({ name }) => name === skill.name);
    const schoolRank = schoolRanks.get(skill.id) ?? 0;
    const grantedRank = Math.min(
      10,
      schoolRank + freeSkills.filter((slug) => slug === skill.slug).length,
    );
    const names = new Set(starting?.emphases ?? []);
    for (const emphasis of emphases) {
      const name = emphasis.emphasis?.name ?? emphasis.customName;
      if (name) names.add(name);
    }
    const selectedEmphases = [...names];
    return {
      ...skill,
      sourceRestricted: !allowed(skill),
      emphases: skill.emphases.filter(allowed),
      ...trainingRank(
        starting?.rank ?? 0,
        grantedRank,
        purchases,
        rankCorrections?.skills?.[skill.id],
      ),
      schoolSkill: schoolRank > 0,
      selectedEmphases,
      availableEmphases: skill.emphases
        .filter(allowed)
        .filter(({ name }) => !names.has(name))
        .map(({ id, name }) => ({ id, name })),
      masteries: skill.masteries.filter(allowed).map(({ effects, ...mastery }) => ({
        ...mastery,
        effects: skillMasteryEffectsSchema.nullable().safeParse(effects).data ?? undefined,
      })),
    };
  });

  // Keep the historical base of older sheets, including individually paid Void ranks.
  const legacyVoid =
    summary.rings.VOID < 3 ||
    character.attributePurchases.some((p) => p.attribute === "VOID" && p.fromRank === 2);
  const minima = startingAttributes(
    character.familyProfile?.bonus,
    school && {
      bonus: school.bonus,
      kihoRules: legacyVoid
        ? undefined
        : kihoRulesSchema.nullish().parse(school.additionalOptions)?.kiho,
    },
  );
  const attributes = Object.values(Attribute).map((attribute) => {
    const minimum = minima[attribute];
    return {
      attribute,
      ...trainingRank(
        summary.attributes?.[attribute] ??
          (attribute === "VOID" ? summary.rings.VOID : undefined) ??
          minimum,
        minimum,
        character.attributePurchases.filter((purchase) => purchase.attribute === attribute),
        rankCorrections?.attributes?.[attribute],
      ),
    };
  });
  const scores = Object.fromEntries(
    attributes.map(({ attribute, rank }) => [attribute, rank]),
  ) as Record<Attribute, number>;
  const rings: Record<string, number> = summary.attributes
    ? getRings(scores)
    : { ...summary.rings, VOID: scores.VOID };
  const legacySkills = summary.skills.filter(({ name }) => !matchedNames.has(name));
  return {
    ...calculateInsight(rings, [
      ...acquired.filter(({ rank }) => rank > 0),
      ...legacySkills.map((skill) => ({ ...skill, masteries: [] })),
    ]),
    acquired,
    allowedSourcebookIds: character.allowedSourcebookIds,
    attributes,
    scores,
    rings,
  };
}

export async function pendingSchoolTransition(db: Prisma.TransactionClient, characterId: string) {
  return db.characterSchoolTransition.findFirst({
    where: { characterId, activatedAt: null },
    select: {
      traitSelectionId: true,
      nextInsightRank: true,
      targetSchool: { select: { id: true, slug: true, name: true, sourcebookId: true } },
    },
  });
}

function schoolRequirements(
  training: NonNullable<Awaited<ReturnType<typeof currentTraining>>>,
  school: NonNullable<Awaited<ReturnType<typeof loadSchoolSkills>>>,
) {
  const acquired = training.acquired.filter(({ rank }) => rank >= 1);
  const choicePositions = new Set(
    school.choices.filter(({ kind }) => kind !== "EMPHASIS").map(({ position }) => position),
  );
  const fixedIds = new Set(
    school.grants
      .filter(({ position }) => !choicePositions.has(position))
      .map(({ skillId }) => skillId),
  );
  const optionGroups = school.choices.flatMap((choice) =>
    choice.kind === "FILTER"
      ? Array.from({ length: choice.count }, () =>
          acquired
            .filter((skill) => !fixedIds.has(skill.id) && matchesSkillFilter(skill, choice.filter))
            .map(({ id }) => id),
        )
      : [],
  );
  // Each open school-skill slot must be backed by a distinct skill at rank 1 or higher.
  const assigned = new Map<string, number>();
  function assign(slot: number, visited: Set<string>): boolean {
    return optionGroups[slot].some((id) => {
      if (visited.has(id)) return false;
      visited.add(id);
      const previous = assigned.get(id);
      if (previous !== undefined && !assign(previous, visited)) return false;
      assigned.set(id, slot);
      return true;
    });
  }
  const missing = school.grants
    .filter(({ skillId }) => fixedIds.has(skillId) && !acquired.some(({ id }) => id === skillId))
    .map(({ skill }) => skill.name);
  if (!optionGroups.every((_, slot) => assign(slot, new Set())))
    missing.push("les compétences d’école au choix au rang 1");
  if (school.choices.some(({ kind }) => kind === "MANUAL"))
    missing.push("les choix de compétences à vérifier");
  return [...new Set(missing)];
}

export async function schoolDecreaseIssue(
  tx: Prisma.TransactionClient,
  characterId: string,
  training: NonNullable<Awaited<ReturnType<typeof currentTraining>>>,
) {
  const transitions = await tx.characterSchoolTransition.findMany({
    where: { characterId, activatedAt: { not: null } },
    select: { nextInsightRank: true, targetSchool: { select: { slug: true, name: true } } },
  });
  for (const { nextInsightRank, targetSchool } of transitions) {
    if (training.insightRank < nextInsightRank)
      return `${targetSchool.name} exige un rang de Réputation d’au moins ${nextInsightRank}.`;
    const school = await loadSchoolSkills(targetSchool.slug, tx);
    if (!school) return `Les prérequis de ${targetSchool.name} sont indisponibles.`;
    const missing = schoolRequirements(training, school);
    if (missing.length)
      return `Prérequis de ${targetSchool.name} à respecter (${missing.join(", ")}).`;
  }
  return null;
}

export async function refreshSchoolTransition(
  tx: Prisma.TransactionClient,
  characterId: string,
  snapshot: unknown,
) {
  const pending = await pendingSchoolTransition(tx, characterId);
  if (!pending) return;
  const [training, school] = await Promise.all([
    currentTraining(tx, characterId, snapshot),
    loadSchoolSkills(pending.targetSchool.slug, tx),
  ]);
  if (
    !training ||
    !school ||
    !training.allowedSourcebookIds.includes(pending.targetSchool.sourcebookId)
  )
    return;

  const requirements = schoolRequirements(training, school);
  if (
    !canActivateSchoolTransition(
      training.insightRank,
      pending.nextInsightRank,
      requirements.length === 0,
    )
  )
    return;

  const last = await tx.characterSchoolStep.findFirst({
    where: { characterId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  const activated = await tx.characterSchoolTransition.updateMany({
    where: { characterId, traitSelectionId: pending.traitSelectionId, activatedAt: null },
    data: { activatedAt: new Date() },
  });
  if (activated.count)
    await tx.characterSchoolStep.create({
      data: {
        characterId,
        schoolId: pending.targetSchool.id,
        position: (last?.position ?? -1) + 1,
        schoolRank: 1,
        insightRank: training.insightRank,
      },
    });
}

export async function schoolOptions(ownerId: string, id: string) {
  const character = await prisma.character.findFirst({
    where: { id, ownerId, finalizedAt: { not: null } },
    select: {
      schoolSteps: {
        orderBy: { position: "desc" },
        select: {
          school: {
            select: {
              id: true,
              types: true,
              skillGrants: { select: { skill: { select: { slug: true } } } },
            },
          },
        },
      },
    },
  });
  if (!character) return null;
  return {
    current: character.schoolSteps[0]?.school,
    history: character.schoolSteps.map(({ school }) => school),
  };
}
