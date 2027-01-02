import { grantedItems } from "@/features/character-sheet/equipment-service";
import type { Prisma } from "@/generated/prisma/client";
import { getSkillRankCost } from "@/rules-engine/creation/skill-rules";
import { Ring } from "@/generated/prisma/enums";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import {
  catalogPrerequisitesSchema,
  traitEffectsSchema,
} from "@/rules-engine/creation/catalog-schemas";
import { storedDraftSchema, traitValuesSchema } from "@/rules-engine/creation/character-schema";
import {
  evaluateTraitAcquisition,
  type TraitAcquisition,
} from "@/rules-engine/progression/trait-acquisition";
import { remainingExperience } from "@/features/character-builder/character-service";
import {
  currentTraining,
  pendingSchoolTransition,
  refreshSchoolTransition,
} from "./school-service";
import { incompatibleSchoolTypes } from "@/rules-engine/progression/school-transition";
import { loadTraitCatalog } from "@/features/character-builder/catalog-service";

async function traitCatalog(db: Prisma.TransactionClient, ids: string[]) {
  const [traits, affiliations, skills] = await Promise.all([
    loadTraitCatalog(db, ids),
    db.affiliation.findMany({
      where: { playable: true },
      orderBy: { name: "asc" },
      select: { slug: true, name: true },
    }),
    db.skill.findMany({
      where: { supersededById: null, sourcebookId: { in: ids } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, group: true },
    }),
  ]);
  return { traits, affiliations, skills };
}

type Catalog = Awaited<ReturnType<typeof traitCatalog>>;

async function acquisitionCharacter(tx: Prisma.TransactionClient, ownerId: string, id: string) {
  return tx.character.findFirst({
    where: { id, ownerId, finalizedAt: { not: null } },
    select: {
      updatedAt: true,
      allowedSourcebookIds: true,
      honor: true,
      status: true,
      affiliation: { select: { slug: true } },
      familyProfile: { select: { slug: true } },
      initialSchool: { select: { types: true, slug: true, affinityDeficiency: true } },
      schoolSteps: {
        orderBy: { position: "desc" },
        select: {
          school: {
            select: {
              id: true,
              types: true,
              slug: true,
              affinityDeficiency: true,
              skillGrants: { select: { skill: { select: { slug: true } } } },
            },
          },
        },
      },
      traitSelections: {
        select: {
          choices: true,
          trait: { select: { id: true, slug: true, prerequisites: true, effects: true } },
        },
      },
      rulesSnapshot: { select: { data: true } },
    },
  });
}

function acquisitionContext(
  character: NonNullable<Awaited<ReturnType<typeof acquisitionCharacter>>>,
  { skills, affiliations }: Catalog,
) {
  const school = character.schoolSteps[0]?.school ?? character.initialSchool;
  const finalSnapshot = character.rulesSnapshot?.data;
  const draft = storedDraftSchema.safeParse(
    typeof finalSnapshot === "object" && finalSnapshot !== null && "draft" in finalSnapshot
      ? finalSnapshot.draft
      : null,
  ).data?.choices;
  const affinity = z.object({ deficiency: z.enum(Ring) }).safeParse(school?.affinityDeficiency);
  const deficiency =
    school?.slug === "chuda-shugenja-school"
      ? draft?.affinity || undefined
      : (affinity.data?.deficiency ?? (school?.affinityDeficiency == null ? null : undefined));
  return {
    ownedTraits: character.traitSelections.map(({ trait, choices }) => ({
      ...trait,
      prerequisites: catalogPrerequisitesSchema.nullable().parse(trait.prerequisites) ?? undefined,
      choices: traitValuesSchema.parse(choices ?? {}),
      effects: traitEffectsSchema.nullable().parse(trait.effects) ?? undefined,
    })),
    affiliationSlugs: character.affiliation ? [character.affiliation.slug] : [],
    familyProfileSlug: character.familyProfile?.slug,
    schoolTypes: school?.types ?? [],
    deficientRing: deficiency,
    schoolSkillSlugs: character.schoolSteps[0]?.school.skillGrants.map(({ skill }) => skill.slug),
    choiceAffiliationSlugs: affiliations.map(({ slug }) => slug),
    skillSlugs: skills.map(({ slug }) => slug),
    skillGroups: Object.fromEntries(skills.map(({ slug, group }) => [slug, group])),
  };
}

export async function sheetTraitOptions(
  ownerId: string,
  id: string,
  db: Prisma.TransactionClient = prisma,
) {
  const character = await acquisitionCharacter(db, ownerId, id);
  if (!character) throw new Error("Fiche indisponible.");
  const [catalog, schools, pending] = await Promise.all([
    traitCatalog(db, character.allowedSourcebookIds),
    db.school.findMany({
      where: {
        playable: true,
        category: "BASIC",
        sourcebookId: { in: character.allowedSourcebookIds },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, types: true },
    }),
    pendingSchoolTransition(db, id),
  ]);
  const history = character.schoolSteps.map(({ school }) => school);
  const targets =
    !pending && history.length
      ? schools.filter(
          (school) =>
            !history.some(({ id }) => id === school.id) &&
            !incompatibleSchoolTypes(
              history.flatMap(({ types }) => types),
              school.types,
            ),
        )
      : [];
  return {
    ...catalog,
    context: acquisitionContext(character, catalog),
    schools: targets.map(({ id, name }) => ({ id, name })),
    pending,
  };
}

export async function acquireTrait(ownerId: string, id: string, acquisition: TraitAcquisition) {
  return prisma.$transaction((tx) => applyTrait(tx, ownerId, id, undefined, acquisition));
}

export async function applySheetTraits(
  tx: Prisma.TransactionClient,
  ownerId: string,
  id: string,
  catalog: Catalog,
  entries: { acquisition: TraitAcquisition; cost: number }[],
) {
  for (const { acquisition, cost } of entries) {
    const issues = await applyTrait(tx, ownerId, id, catalog, acquisition, cost);
    if (issues.length) return issues;
  }
  return [];
}

async function applyTrait(
  tx: Prisma.TransactionClient,
  ownerId: string,
  id: string,
  suppliedCatalog: Catalog | undefined,
  acquisition: TraitAcquisition,
  expectedCost?: number,
) {
  const character = await acquisitionCharacter(tx, ownerId, id);
  if (!character) return ["Cette fiche est indisponible."];
  const catalog = suppliedCatalog ?? (await traitCatalog(tx, character.allowedSourcebookIds));
  const { traits, skills } = catalog;
  const trait = traits.find((row) => row.id === acquisition.traitId);
  if (!trait) return ["Cette option est indisponible."];
  const experience = await tx.characterExperienceEntry.findMany({
    where: { characterId: id },
    select: { phase: true, amount: true },
  });
  const finalSnapshot = character.rulesSnapshot?.data;
  const result = evaluateTraitAcquisition(trait, acquisition, {
    ...acquisitionContext(character, catalog),
    availableXp: remainingExperience(experience, finalSnapshot),
    honorRank: character.honor === null ? undefined : Math.floor(character.honor.toNumber()),
    statusRank: character.status === null ? undefined : Math.floor(character.status.toNumber()),
  });
  if (expectedCost !== undefined && expectedCost !== result.cost && !result.issues.length)
    return [
      `Le coût de ${trait.name} a changé. Retirez cette acquisition et ajoutez-la de nouveau.`,
    ];
  if (result.issues.length) return result.issues;
  const transition = trait.effects?.some(({ kind }) => kind === "SCHOOL_TRANSITION");
  const training =
    result.effects.freeSkills.length || transition
      ? await currentTraining(tx, id, finalSnapshot)
      : null;
  if ((transition || result.effects.freeSkills.length) && !training)
    return ["Le bilan de création manque pour calculer la progression."];
  const target =
    transition && acquisition.schoolId
      ? await tx.school.findFirst({
          where: {
            id: acquisition.schoolId,
            playable: true,
            category: "BASIC",
            sourcebookId: { in: character.allowedSourcebookIds },
          },
          select: { id: true, types: true },
        })
      : null;
  if (transition) {
    if (
      !target ||
      !character.schoolSteps.length ||
      character.schoolSteps.some(({ school }) => school.id === target.id)
    )
      return ["Choisissez une autre école de base pour poursuivre la formation."];
    if (
      incompatibleSchoolTypes(
        character.schoolSteps.flatMap(({ school }) => school.types),
        target.types,
      )
    )
      return ["Un personnage ne peut pas cumuler les rangs d’écoles de bushi et de shugenja."];
    if (await pendingSchoolTransition(tx, id))
      return ["Un changement d’école est déjà en attente."];
  }
  const freeSkills = result.effects.freeSkills.map((slug) =>
    skills.find((skill) => skill.slug === slug),
  );
  if (freeSkills.some((skill) => !skill)) return ["Une compétence accordée manque au catalogue."];

  const updated = await tx.character.updateMany({
    where: { id, ownerId, updatedAt: character.updatedAt },
    data: {
      updatedAt: new Date(Math.max(Date.now(), character.updatedAt.getTime() + 1)),
      status:
        result.effects.statusDelta && character.status !== null
          ? { increment: result.effects.statusDelta }
          : undefined,
    },
  });
  if (!updated.count) return ["La fiche vient de changer. Réessayez."];

  const experienceEntry =
    trait.kind === "ADVANTAGE" && acquisition.mode === "PURCHASE"
      ? await tx.characterExperienceEntry.create({
          data: {
            characterId: id,
            phase: "CAMPAIGN",
            kind: "PURCHASE",
            amount: -result.cost,
            reason: trait.name,
          },
          select: { id: true },
        })
      : undefined;
  const selection = await tx.characterTraitSelection.create({
    data: {
      characterId: id,
      traitId: trait.id,
      phase: "CAMPAIGN",
      choices: acquisition.choices,
      acquisitionNote: acquisition.note || null,
      experienceEntryId: experienceEntry?.id,
    },
  });
  if (target && training)
    await tx.characterSchoolTransition.create({
      data: {
        characterId: id,
        traitSelectionId: selection.id,
        targetSchoolId: target.id,
        nextInsightRank: training.insightRank + 1,
      },
    });
  if (result.effects.equipment.length)
    await tx.characterEquipment.createMany({
      data: (await grantedItems(tx, result.effects.equipment, character.allowedSourcebookIds)).map(
        (item) => ({ characterId: id, ...item }),
      ),
    });
  for (const skill of freeSkills) {
    if (!skill) continue;
    const fromRank = training?.acquired.find(({ id }) => id === skill.id)?.rank ?? 0;
    if (fromRank >= 10) continue;
    await tx.characterSkill.upsert({
      where: { characterId_skillId: { characterId: id, skillId: skill.id } },
      create: { characterId: id, skillId: skill.id },
      update: {},
    });
    await tx.characterSkillPurchase.create({
      data: { characterId: id, skillId: skill.id, fromRank, toRank: fromRank + 1 },
    });
  }
  await refreshSchoolTransition(tx, id, finalSnapshot);
  return [];
}

export async function trainForSchool(ownerId: string, id: string, skillId: string) {
  return prisma.$transaction(async (tx) => {
    const character = await tx.character.findFirst({
      where: { id, ownerId, finalizedAt: { not: null } },
      select: {
        updatedAt: true,
        allowedSourcebookIds: true,
        rulesSnapshot: { select: { data: true } },
        traitSelections: { select: { trait: { select: { slug: true } } } },
        experienceEntries: { select: { phase: true, amount: true } },
      },
    });
    if (!character || !(await pendingSchoolTransition(tx, id)))
      return ["Aucune formation en attente."];
    const snapshot = character.rulesSnapshot?.data;
    const [training, skill] = await Promise.all([
      currentTraining(tx, id, snapshot),
      tx.skill.findFirst({
        where: {
          id: skillId,
          supersededById: null,
          sourcebookId: { in: character.allowedSourcebookIds },
        },
        select: { id: true, name: true, category: true, slug: true },
      }),
    ]);
    if (!training || !skill) return ["Cette compétence est indisponible."];
    const fromRank = training.acquired.find(({ id }) => id === skillId)?.rank ?? 0;
    if (fromRank >= 10) return ["La compétence a déjà atteint le rang 10."];
    const toRank = fromRank + 1;
    const obtuse = character.traitSelections.some(({ trait }) => trait.slug === "obtuse");
    const cost = getSkillRankCost(skill, toRank, obtuse);
    if (cost > remainingExperience(character.experienceEntries, snapshot)) {
      return [`Le rang ${toRank} coûte ${cost} XP. Le budget disponible est insuffisant.`];
    }
    const updated = await tx.character.updateMany({
      where: { id, ownerId, updatedAt: character.updatedAt },
      data: { updatedAt: new Date(Math.max(Date.now(), character.updatedAt.getTime() + 1)) },
    });
    if (!updated.count) return ["La fiche vient de changer. Réessayez."];
    await tx.characterSkill.upsert({
      where: { characterId_skillId: { characterId: id, skillId } },
      create: { characterId: id, skillId },
      update: {},
    });
    const entry = await tx.characterExperienceEntry.create({
      data: {
        characterId: id,
        phase: "CAMPAIGN",
        kind: "PURCHASE",
        amount: -cost,
        reason: skill.name,
      },
      select: { id: true },
    });
    await tx.characterSkillPurchase.create({
      data: { characterId: id, skillId, fromRank, toRank, experienceEntryId: entry.id },
    });
    await refreshSchoolTransition(tx, id, snapshot);
    return [];
  });
}
