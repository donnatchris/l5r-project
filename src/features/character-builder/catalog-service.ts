import { equipmentOptions, roninEquipment } from "@/rules-engine/creation/character-rules";
import { loadEquipment } from "@/features/character-sheet/equipment-service";
import { coreSourcebookId } from "@/rules-engine/sourcebooks";
import { storedTattooSchema, tattooSchoolSchema, togashiId } from "@/rules-engine/tattoos";
import { kihoRulesSchema } from "@/rules-engine/kihos";
import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { loadSchoolSkills } from "@/lib/skill-catalog";
import type {
  CreationCatalog,
  OriginCatalog,
  Source,
} from "@/rules-engine/creation/character-catalog";
import type { OriginChoices } from "@/rules-engine/creation/character-schema";
import {
  catalogPrerequisitesSchema,
  startingSpellsSchema,
  traitChoicesSchema,
  traitEffectsSchema,
  traitPricingSchema,
} from "@/rules-engine/creation/catalog-schemas";
import { evaluateOrigin } from "@/rules-engine/creation/origin-rules";
import { skillMasteryEffectsSchema } from "@/rules-engine/creation/skill-schemas";
import { getSchoolAffinityChoice, schoolAffinitySchema } from "@/rules-engine/spell-rules";

const orderByName = { name: "asc" } as const;
const identity = { id: true, slug: true, name: true } as const;
const sourcebook = { select: { name: true } } as const;
const printedSource = { sourcebook, sourcePageStart: true, sourcePageEnd: true } as const;
const roninLink = { affiliation: { slug: "ronin" }, kind: "LISTED" } as const;
export const startingTechniqueWhere = { OR: [{ rank: 1 }, { rank: null }] };

const entryRankSchema = z.object({ entryRank: z.literal(1) });
const equipmentSchema = z.object({
  items: z.array(z.string().min(1)),
  currency: z.partialRecord(z.enum(["koku", "bu", "zeni"]), z.int().positive()).optional(),
});

export function source(row: {
  sourcebook: { name: string };
  sourcePageStart: number;
  sourcePageEnd: number | null;
}): Source {
  return {
    sourcebook: row.sourcebook.name,
    page: row.sourcePageStart,
    ...(row.sourcePageEnd && row.sourcePageEnd !== row.sourcePageStart
      ? { endPage: row.sourcePageEnd }
      : {}),
  };
}

export async function loadOriginCatalog(ids = [coreSourcebookId]): Promise<OriginCatalog> {
  const [affiliations, families, schools, differentSchool] = await Promise.all([
    prisma.affiliation.findMany({
      where: { playable: true },
      orderBy: orderByName,
      select: { ...identity, kind: true, description: true, primaryColor: true },
    }),
    prisma.familyProfile.findMany({
      where: { playable: true, affiliation: { playable: true }, sourcebookId: { in: ids } },
      orderBy: { family: orderByName },
      select: {
        id: true,
        slug: true,
        description: true,
        family: { select: { name: true } },
        affiliationId: true,
        bonus: true,
        validFromYear: true,
        validUntilYear: true,
        requirements: true,
        effects: true,
        sourcebook,
        sourcePage: true,
      },
    }),
    prisma.school.findMany({
      where: {
        playable: true,
        sourcebookId: { in: ids },
        OR: [
          { category: "BASIC" },
          { category: "ALTERNATE_PATH", affiliations: { some: roninLink } },
        ],
      },
      orderBy: orderByName,
      select: {
        ...identity,
        ...printedSource,
        description: true,
        bonus: true,
        category: true,
        types: true,
        prerequisites: true,
        affiliations: {
          where: {
            affiliation: { playable: true },
            OR: [{ sourcebookId: null }, { sourcebookId: { in: ids } }],
          },
          select: {
            affiliationId: true,
            affiliation: { select: { slug: true } },
            kind: true,
            validFromYear: true,
            validUntilYear: true,
            sourcebook,
            sourcePage: true,
            familyLinks: { select: { familyProfileId: true } },
          },
        },
      },
    }),
    prisma.characterTrait.findUnique({
      where: { slug: "different-school", sourcebookId: { in: ids } },
      select: { ...identity, ...printedSource },
    }),
  ]);
  return {
    affiliations,
    families: families.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.family.name,
      description: row.description,
      affiliationId: row.affiliationId,
      bonus: row.bonus,
      from: row.validFromYear,
      until: row.validUntilYear,
      review: row.requirements != null || row.effects != null,
      source: { sourcebook: row.sourcebook.name, page: row.sourcePage },
    })),
    schools: schools.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      bonus: row.bonus,
      category: row.category,
      types: row.types,
      source: source(row),
      roninEntry:
        row.category === "ALTERNATE_PATH" &&
        entryRankSchema.safeParse(row.prerequisites).success &&
        row.affiliations.some(
          (link) => link.affiliation.slug === "ronin" && link.kind === "LISTED",
        ),
      links: row.affiliations.map((link) => ({
        affiliationId: link.affiliationId,
        kind: link.kind,
        from: link.validFromYear,
        until: link.validUntilYear,
        familyIds: link.familyLinks.map(({ familyProfileId }) => familyProfileId),
        source:
          link.sourcebook && link.sourcePage
            ? { sourcebook: link.sourcebook.name, page: link.sourcePage }
            : null,
      })),
    })),
    differentSchool: differentSchool && {
      id: differentSchool.id,
      slug: differentSchool.slug,
      name: differentSchool.name,
      source: source(differentSchool),
    },
  };
}

export async function loadTraitCatalog(
  db: Prisma.TransactionClient = prisma,
  ids = [coreSourcebookId],
) {
  const rows = await db.characterTrait.findMany({
    where: { sourcebookId: { in: ids } },
    orderBy: orderByName,
    select: {
      ...identity,
      ...printedSource,
      description: true,
      kind: true,
      subtype: true,
      basePoints: true,
      pricing: true,
      choices: true,
      effects: true,
      prerequisites: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    kind: row.kind,
    subtype: row.subtype,
    description: row.description,
    basePoints: row.basePoints,
    source: source(row),
    pricing: row.pricing == null ? undefined : traitPricingSchema.parse(row.pricing),
    choices: row.choices == null ? undefined : traitChoicesSchema.parse(row.choices),
    effects: row.effects == null ? undefined : traitEffectsSchema.parse(row.effects),
    prerequisites:
      row.prerequisites == null ? undefined : catalogPrerequisitesSchema.parse(row.prerequisites),
  }));
}

export async function loadSpellCatalog(
  db: Prisma.TransactionClient = prisma,
  ids = [coreSourcebookId],
): Promise<CreationCatalog["spells"]> {
  const spells = await db.spell.findMany({
    where: { sourcebookId: { in: ids } },
    orderBy: orderByName,
    select: {
      ...identity,
      ...printedSource,
      description: true,
      rings: true,
      tradition: true,
      masteryLevel: true,
      prerequisites: true,
    },
  });
  return spells.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    rings: row.rings,
    tradition: row.tradition,
    masteryLevel: row.masteryLevel,
    source: source(row),
    prerequisites:
      row.prerequisites == null ? undefined : catalogPrerequisitesSchema.parse(row.prerequisites),
  }));
}

export async function loadTattooCatalog(
  db: Prisma.TransactionClient = prisma,
  ids = [coreSourcebookId],
  acquiredIds: string[] = [],
) {
  const rows = await db.tattoo.findMany({
    where: { OR: [{ sourcebookId: { in: ids } }, { id: { in: acquiredIds } }] },
    include: { sourcebook },
  });
  return rows.map(({ sourcebook, ...row }) => ({
    ...storedTattooSchema.parse(row),
    sourcebookName: sourcebook.name,
  }));
}

export async function loadKihoCatalog(
  db: Prisma.TransactionClient = prisma,
  ids = [coreSourcebookId],
) {
  const rows = await db.kiho.findMany({
    where: { sourcebookId: { in: ids } },
    orderBy: [{ masteryLevel: "asc" }, orderByName],
    select: {
      ...identity,
      ...printedSource,
      description: true,
      ring: true,
      type: true,
      masteryLevel: true,
      atemi: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    ring: row.ring,
    type: row.type,
    masteryLevel: row.masteryLevel,
    atemi: row.atemi,
    source: source(row),
  }));
}

export async function loadKataCatalog(
  db: Prisma.TransactionClient = prisma,
  ids = [coreSourcebookId],
): Promise<CreationCatalog["katas"]> {
  const katas = await db.kata.findMany({
    where: { sourcebookId: { in: ids } },
    orderBy: orderByName,
    select: {
      ...identity,
      ...printedSource,
      description: true,
      ring: true,
      masteryLevel: true,
      schoolAccess: true,
      prerequisites: true,
      schools: {
        select: {
          schoolId: true,
          school: {
            select: {
              affiliations: {
                where: {
                  kind: "LISTED",
                  OR: [{ sourcebookId: null }, { sourcebookId: { in: ids } }],
                },
                select: { affiliationId: true },
              },
            },
          },
        },
      },
    },
  });
  return katas.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    ring: row.ring,
    masteryLevel: row.masteryLevel,
    schoolAccess: row.schoolAccess,
    source: source(row),
    listedSchoolIds: row.schools.map(({ schoolId }) => schoolId),
    listedClanIds: [
      ...new Set(
        row.schools.flatMap(({ school }) =>
          school.affiliations.map(({ affiliationId }) => affiliationId),
        ),
      ),
    ],
    prerequisites:
      row.prerequisites == null ? undefined : catalogPrerequisitesSchema.parse(row.prerequisites),
  }));
}

export async function loadTrainingOptions(
  origins: OriginCatalog,
  origin: OriginChoices,
  ids = [coreSourcebookId],
) {
  const catalog = await loadCreationCatalog(origins, origin, { trainingOnly: true, ids });
  return (
    catalog && {
      equipmentProfiles: catalog.equipmentProfiles,
      school: catalog.school,
      skills: catalog.skills,
      kihos: catalog.kihos,
      tattoos: catalog.tattoos,
    }
  );
}

export async function loadCreationCatalog(
  originCatalog: OriginCatalog,
  origin: OriginChoices,
  { trainingOnly = false, ids = [coreSourcebookId] } = {},
): Promise<CreationCatalog | null> {
  const selection = evaluateOrigin(originCatalog, origin);
  if (selection.issues.length) return null;
  const schoolId = selection.school?.id;
  const schoolTypes = selection.school?.types ?? [];
  const [school, schoolSkills, skills, traits, spells, katas, kihos] = await Promise.all([
    schoolId
      ? prisma.school.findUniqueOrThrow({
          where: { id: schoolId, sourcebookId: { in: ids } },
          select: {
            ...identity,
            ...printedSource,
            types: true,
            bonus: true,
            startingHonor: true,
            startingSpells: true,
            startingEquipment: true,
            affinityDeficiency: true,
            additionalOptions: true,
            prerequisites: true,
            affiliations: {
              where: {
                kind: "LISTED",
                OR: [{ sourcebookId: null }, { sourcebookId: { in: ids } }],
              },
              select: { affiliationId: true },
            },
            techniques: {
              where: {
                AND: [
                  startingTechniqueWhere,
                  { OR: [{ sourcebookId: null }, { sourcebookId: { in: ids } }] },
                ],
              },
              select: { id: true, name: true, description: true, sourcebook, sourcePage: true },
            },
          },
        })
      : null,
    selection.school ? loadSchoolSkills(selection.school.slug) : null,
    prisma.skill.findMany({
      where: { supersededById: null, sourcebookId: { in: ids } },
      orderBy: orderByName,
      select: {
        ...identity,
        category: true,
        description: trainingOnly,
        group: true,
        lowUse: true,
        emphases: {
          where: { sourcebookId: { in: ids } },
          orderBy: orderByName,
          select: { id: true, name: true },
        },
        masteries: {
          where: { sourcebookId: { in: ids } },
          orderBy: { rank: "asc" },
          select: { rank: true, description: true, sourcePage: true, effects: true },
        },
      },
    }),
    trainingOnly ? [] : loadTraitCatalog(prisma, ids),
    !trainingOnly && schoolTypes.includes("SHUGENJA") ? loadSpellCatalog(prisma, ids) : [],
    !trainingOnly && schoolTypes.includes("BUSHI") ? loadKataCatalog(prisma, ids) : [],
    schoolTypes.some((t) => ["MONK", "SHUGENJA", "NINJA"].includes(t))
      ? loadKihoCatalog(prisma, ids)
      : [],
  ]);
  const affinity = schoolAffinitySchema.safeParse(school?.affinityDeficiency);
  const affinityChoice = getSchoolAffinityChoice(school?.slug);
  const equipment =
    school?.startingEquipment == null
      ? { items: [], currency: {} }
      : equipmentSchema.parse(school.startingEquipment);

  const labels = origin.path === "RONIN_WITHOUT_SCHOOL" ? roninEquipment.items : equipment.items;
  const equipmentProfiles = labels.some((label) => equipmentOptions(label, []) !== null)
    ? await loadEquipment(prisma, ids)
    : [];
  const eligible = new Set(
    labels.flatMap(
      (label) => equipmentOptions(label, equipmentProfiles)?.map((o) => o.profile.id) ?? [],
    ),
  );
  return {
    equipmentProfiles: equipmentProfiles.filter((profile) => eligible.has(profile.id)),
    school:
      school && schoolSkills
        ? {
            id: school.id,
            slug: school.slug,
            name: school.name,
            types: school.types,
            bonus: school.bonus,
            honor: school.startingHonor?.toNumber() ?? null,
            source: source(school),
            affiliationIds: school.affiliations.map(({ affiliationId }) => affiliationId),
            spellRules:
              school.startingSpells == null
                ? undefined
                : startingSpellsSchema.parse(school.startingSpells),
            affinity: affinity.data?.affinity ?? null,
            deficiency: affinity.data?.deficiency ?? null,
            affinityChoice,
            kihoRules: kihoRulesSchema.nullish().parse(school.additionalOptions)?.kiho,
            additionalReview:
              (school.id === togashiId
                ? !z
                    .strictObject({ tattoos: tattooSchoolSchema })
                    .safeParse(school.additionalOptions).success
                : school.additionalOptions != null &&
                  Object.keys(school.additionalOptions).some((key) => key !== "kiho")) ||
              (school.affinityDeficiency != null && !affinity.success && !affinityChoice),
            prerequisitesReview: school.prerequisites != null && !selection.school?.roninEntry,
            equipment: { items: equipment.items, currency: equipment.currency ?? {} },
            skillChoices: schoolSkills.choices.map((choice) => {
              if (choice.kind !== "FILTER") return choice;
              return {
                kind: choice.kind,
                position: choice.position,
                count: choice.count,
                rank: choice.rank,
                filter: choice.filter,
              };
            }),
            grants: schoolSkills.grants.map(({ position, skillId, rank, emphasisId }) => ({
              position,
              skillId,
              rank,
              emphasisId,
            })),
            requirements: schoolSkills.requirements.map(({ skillId, minRank, emphasisId }) => ({
              skillId,
              minRank,
              emphasisId,
            })),
            criteria: schoolSkills.criteria,
            techniques: school.techniques.map(
              ({ id, name, description, sourcebook, sourcePage }) => ({
                id,
                name,
                description,
                source:
                  sourcebook && sourcePage
                    ? { sourcebook: sourcebook.name, page: sourcePage }
                    : source(school),
              }),
            ),
          }
        : null,
    skills: skills.map((row) => ({
      ...row,
      masteries: row.masteries.map((mastery) => ({
        ...mastery,
        effects:
          mastery.effects == null ? undefined : skillMasteryEffectsSchema.parse(mastery.effects),
      })),
    })),
    traits,
    spells,
    tattoos: schoolId === togashiId ? await loadTattooCatalog(prisma, ids) : [],
    kihos,
    katas,
  };
}
