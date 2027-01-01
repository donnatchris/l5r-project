import {
  tattooCatalogSchema,
  tattooSchoolSchema,
  togashiId,
} from "../../../src/rules-engine/tattoos";
import { z } from "zod";

import type { Prisma } from "../../../src/generated/prisma/client";
import {
  AffiliationKind,
  Attribute,
  CharacterTraitKind,
  CharacterTraitSubtype,
  FamilyKind,
  KataSchoolAccess,
  KihoType,
  Ring,
  SchoolAffiliationKind,
  SchoolCategory,
  SchoolType,
  SpellTradition,
} from "../../../src/generated/prisma/enums";
import {
  catalogPrerequisitesSchema,
  startingSpellsSchema,
  traitChoicesSchema,
  traitEffectsSchema,
  traitPricingSchema,
} from "../../../src/rules-engine/creation/catalog-schemas";
import affiliations from "./affiliations.json";
import characterTraits from "./character-traits.json";
import families from "./families.json";
import familyProfiles from "./family-profiles.json";
import kataSchools from "./kata-schools.json";
import kihos from "./kihos.json";
import tattoos from "./tattoos.json";
import katas from "./katas.json";
import schoolAffiliations from "./school-affiliations.json";
import schoolFamilyProfiles from "./school-family-profiles.json";
import schools from "./schools.json";
import sourcebooks from "./sourcebooks.json";
import spells from "./spells.json";
import techniques from "./techniques.json";

const text = z.string().trim().min(1);
const key = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const page = z.int().positive();
const count = z.int().positive();
const rank = z.int().min(1).max(5);
const source = { sourcebookId: key, sourcePage: page };
const identity = { id: key, slug: key, name: text };
const catalogEntry = {
  ...identity,
  description: text,
  sourcebookId: key,
  sourcePageStart: page,
  sourcePageEnd: page.optional(),
  prerequisites: catalogPrerequisitesSchema.optional(),
};

const spellSchema = z.strictObject({
  ...catalogEntry,
  tradition: z.enum(SpellTradition),
  rings: z.array(z.enum(Ring)).nonempty(),
  masteryLevel: z.int().min(1).max(6),
  keywords: z.array(key),
  range: text,
  areaOfEffect: text,
  duration: text,
  raises: text,
  castingTime: text.optional(),
});

const kataSchema = z.strictObject({
  ...catalogEntry,
  ring: z.enum(Ring),
  masteryLevel: count,
  schoolAccess: z.enum(KataSchoolAccess),
});

const characterTraitSchema = z
  .strictObject({
    ...catalogEntry,
    kind: z.enum(CharacterTraitKind),
    subtype: z.enum(CharacterTraitSubtype),
    basePoints: z.int().nonnegative().optional(),
    pricing: traitPricingSchema.optional(),
    choices: traitChoicesSchema.optional(),
    effects: traitEffectsSchema.optional(),
  })
  .refine(
    ({ basePoints, pricing }) => (basePoints === undefined) !== (pricing?.basis === undefined),
    "A trait needs either fixed points or a variable price basis.",
  );

const sourceText = z.strictObject({
  kind: z.literal("SOURCE_TEXT"),
  text,
});

const startingSkills = z.strictObject({
  text,
  entries: z
    .array(
      z.discriminatedUnion("kind", [
        z.strictObject({
          kind: z.literal("SKILL"),
          name: text,
          rank: count,
          emphasis: text.optional(),
        }),
        z.strictObject({
          kind: z.literal("CHOICE"),
          count,
          rank: count.optional(),
          text,
        }),
        sourceText,
      ]),
    )
    .nonempty(),
});

const startingEquipment = z.strictObject({
  text,
  items: z.array(text).nonempty(),
  currency: z.partialRecord(z.enum(["koku", "bu", "zeni"]), count).optional(),
  sourcePage: page.optional(),
});

const prerequisites = z.strictObject({
  entryRank: rank.optional(),
  replacementRanks: z.array(rank).nonempty().optional(),
  requirements: z.record(text, text).optional(),
  replaces: text.optional(),
  appointment: text.optional(),
  replacementTiming: text.optional(),
});

const schoolSchema = z.strictObject({
  ...identity,
  category: z.enum(SchoolCategory),
  types: z.array(z.enum(SchoolType)),
  description: text,
  bonus: z.enum(Attribute).optional(),
  startingHonor: z
    .string()
    .regex(/^(?:[0-9]\.[0-9]|10\.0)$/)
    .optional(),
  startingSkills: startingSkills.optional(),
  startingEquipment: startingEquipment.optional(),
  startingSpells: startingSpellsSchema.optional(),
  affinityDeficiency: z
    .union([z.strictObject({ affinity: z.enum(Ring), deficiency: z.enum(Ring) }), sourceText])
    .optional(),
  devotion: z.strictObject({ focus: z.enum(["Shintao", "Fortunist"]) }).optional(),
  prerequisites: prerequisites.optional(),
  replacementRank: rank.optional(),
  special: text.optional(),
  additionalOptions: z.record(text, z.json()).optional(),
  sourcebookId: key,
  sourcePageStart: page,
  sourcePageEnd: page,
});

function uniqueKeys(values: string[], label: string) {
  const keys = new Set(values);
  if (keys.size !== values.length) {
    throw new Error(`Duplicate ${label} in the core catalog.`);
  }
  return keys;
}

function requireReference(keys: Set<string>, value: string, label: string) {
  if (!keys.has(value)) {
    throw new Error(`Unknown ${label} in the core catalog: ${value}`);
  }
}

const originalFiles = {
  affiliations,
  characterTraits,
  families,
  familyProfiles,
  kataSchools,
  katas,
  kihos,
  tattoos,
  schoolAffiliations,
  schoolFamilyProfiles,
  schools,
  sourcebooks,
  spells,
  techniques,
};

export function parseCoreCatalog(
  files: Record<keyof typeof originalFiles, unknown> = originalFiles,
) {
  const catalog = {
    sourcebooks: z
      .array(
        z.strictObject({
          ...identity,
          originalName: text,
          publicationYear: z.int().positive(),
          language: z.literal("en"),
          isCore: z.literal(true),
        }),
      )
      .parse(files.sourcebooks),
    affiliations: z
      .array(
        z.strictObject({
          ...identity,
          kind: z.enum(AffiliationKind),
          summary: text,
          description: text.optional(),
          motto: text.optional(),
        }),
      )
      .parse(files.affiliations),
    families: z
      .array(
        z.strictObject({
          ...identity,
          kind: z.enum(FamilyKind),
        }),
      )
      .parse(files.families),
    familyProfiles: z
      .array(
        z.strictObject({
          id: key,
          slug: key,
          familyId: key,
          affiliationId: key,
          bonus: z.enum(Attribute).optional(),
          description: text,
          context: text.optional(),
          validFromYear: z.int().positive().optional(),
          ...source,
        }),
      )
      .parse(files.familyProfiles),
    schools: z.array(schoolSchema).parse(files.schools),
    schoolAffiliations: z
      .array(
        z.strictObject({
          schoolId: key,
          affiliationId: key,
          kind: z.enum(SchoolAffiliationKind),
          context: text.optional(),
          validFromYear: z.int().positive().optional(),
          ...source,
        }),
      )
      .parse(files.schoolAffiliations),
    schoolFamilyProfiles: z
      .array(
        z.strictObject({
          schoolId: key,
          affiliationId: key,
          familyProfileId: key,
        }),
      )
      .parse(files.schoolFamilyProfiles),
    techniques: z
      .array(
        z.strictObject({
          ...identity,
          schoolId: key,
          rank: rank.optional(),
          description: text,
          ...source,
        }),
      )
      .parse(files.techniques),
    spells: z.array(spellSchema).parse(files.spells),
    tattoos: tattooCatalogSchema.parse(files.tattoos),
    kihos: z
      .array(
        z.strictObject({
          ...identity,
          description: text,
          sourcebookId: key,
          sourcePageStart: page,
          sourcePageEnd: page.optional(),
          ring: z.enum(Ring),
          type: z.enum(KihoType),
          atemi: z.boolean(),
          masteryLevel: count,
        }),
      )
      .length(44)
      .parse(files.kihos),
    katas: z.array(kataSchema).parse(files.katas),
    kataSchools: z.array(z.strictObject({ kataId: key, schoolId: key })).parse(files.kataSchools),
    characterTraits: z.array(characterTraitSchema).parse(files.characterTraits),
  } satisfies {
    sourcebooks: Prisma.SourcebookCreateManyInput[];
    affiliations: Prisma.AffiliationCreateManyInput[];
    families: Prisma.FamilyCreateManyInput[];
    familyProfiles: Prisma.FamilyProfileCreateManyInput[];
    schools: Prisma.SchoolCreateManyInput[];
    schoolAffiliations: Prisma.SchoolAffiliationCreateManyInput[];
    schoolFamilyProfiles: Prisma.SchoolFamilyProfileCreateManyInput[];
    techniques: Prisma.TechniqueCreateManyInput[];
    spells: Prisma.SpellCreateManyInput[];
    tattoos: Prisma.TattooCreateManyInput[];
    kihos: Prisma.KihoCreateManyInput[];
    katas: Prisma.KataCreateManyInput[];
    kataSchools: Prisma.KataSchoolCreateManyInput[];
    characterTraits: Prisma.CharacterTraitCreateManyInput[];
  };

  for (const rows of [
    catalog.sourcebooks,
    catalog.affiliations,
    catalog.families,
    catalog.familyProfiles,
    catalog.schools,
    catalog.techniques,
    catalog.spells,
    catalog.tattoos,
    catalog.kihos,
    catalog.katas,
    catalog.characterTraits,
  ]) {
    uniqueKeys(
      rows.map(({ slug }) => slug),
      "slug",
    );
    uniqueKeys(
      rows.map(({ id }) => id),
      "ID",
    );
  }

  const sourcebookIds = new Set(catalog.sourcebooks.map(({ id }) => id));
  const affiliationIds = new Set(catalog.affiliations.map(({ id }) => id));
  const familyIds = new Set(catalog.families.map(({ id }) => id));
  const schoolsById = new Map(catalog.schools.map((school) => [school.id, school]));

  tattooSchoolSchema.parse(schoolsById.get(togashiId)?.additionalOptions?.tattoos);
  for (const row of catalog.tattoos)
    requireReference(sourcebookIds, row.sourcebookId, "sourcebook");
  const schoolAffiliationKeys = uniqueKeys(
    catalog.schoolAffiliations.map(({ schoolId, affiliationId }) => `${schoolId}/${affiliationId}`),
    "school affiliation",
  );
  const profileAffiliationKeys = new Set(
    catalog.familyProfiles.map(({ id, affiliationId }) => `${id}/${affiliationId}`),
  );
  uniqueKeys(
    catalog.schoolFamilyProfiles.map(
      ({ schoolId, affiliationId, familyProfileId }) =>
        `${schoolId}/${affiliationId}/${familyProfileId}`,
    ),
    "school family profile",
  );
  uniqueKeys(
    catalog.techniques.flatMap(({ schoolId, rank }) =>
      rank === undefined ? [] : [`${schoolId}/${rank}`],
    ),
    "school technique rank",
  );

  for (const row of catalog.familyProfiles) {
    requireReference(familyIds, row.familyId, "family");
    requireReference(affiliationIds, row.affiliationId, "affiliation");
    requireReference(sourcebookIds, row.sourcebookId, "sourcebook");
  }

  for (const row of catalog.schools) {
    requireReference(sourcebookIds, row.sourcebookId, "sourcebook");
    if (row.sourcePageEnd < row.sourcePageStart) {
      throw new Error(`Invalid page range for ${row.name}.`);
    }
  }

  for (const row of catalog.schoolAffiliations) {
    if (!schoolsById.has(row.schoolId)) {
      throw new Error(`Unknown school for affiliation link: ${row.schoolId}`);
    }
    requireReference(affiliationIds, row.affiliationId, "affiliation");
    requireReference(sourcebookIds, row.sourcebookId, "sourcebook");
  }

  for (const row of catalog.schoolFamilyProfiles) {
    requireReference(
      schoolAffiliationKeys,
      `${row.schoolId}/${row.affiliationId}`,
      "school affiliation",
    );
    requireReference(
      profileAffiliationKeys,
      `${row.familyProfileId}/${row.affiliationId}`,
      "family profile",
    );
  }

  for (const row of catalog.techniques) {
    requireReference(sourcebookIds, row.sourcebookId, "sourcebook");
    const school = schoolsById.get(row.schoolId);
    if (
      !school ||
      row.sourcePage < school.sourcePageStart ||
      row.sourcePage > school.sourcePageEnd
    ) {
      throw new Error(`Invalid school or source page for technique ${row.slug}.`);
    }
  }

  const spellSlugs = new Set(catalog.spells.map(({ slug }) => slug));
  const spellNames = new Map(catalog.spells.map(({ name, slug }) => [name, slug]));
  const katasById = new Map(catalog.katas.map((kata) => [kata.id, kata]));
  const traitSlugs = new Set(catalog.characterTraits.map(({ slug }) => slug));
  const affiliationSlugs = new Set(catalog.affiliations.map(({ slug }) => slug));

  for (const row of catalog.kihos) {
    requireReference(sourcebookIds, row.sourcebookId, "sourcebook");
    if ((row.sourcePageEnd ?? row.sourcePageStart) < row.sourcePageStart)
      throw new Error("Invalid kiho pages: " + row.slug);
  }
  for (const row of [...catalog.spells, ...catalog.katas, ...catalog.characterTraits]) {
    requireReference(sourcebookIds, row.sourcebookId, "sourcebook");
    if (row.sourcePageEnd !== undefined && row.sourcePageEnd < row.sourcePageStart) {
      throw new Error(`Invalid page range for ${row.slug}.`);
    }
    for (const slug of [
      ...(row.prerequisites?.excludesTraitSlugs ?? []),
      ...(row.prerequisites?.requiresTraitSlugs ?? []),
    ]) {
      requireReference(traitSlugs, slug, "prerequisite trait");
      if (slug === row.slug && traitSlugs.has(row.slug) && !("rings" in row)) {
        throw new Error(`Self-referencing prerequisite: ${slug}.`);
      }
    }
  }

  for (const row of catalog.spells) {
    uniqueKeys(row.rings, `rings for ${row.slug}`);
    uniqueKeys(row.keywords, `keywords for ${row.slug}`);
  }

  uniqueKeys(
    catalog.kataSchools.map(({ kataId, schoolId }) => `${kataId}/${schoolId}`),
    "kata school",
  );
  const katasWithLinks = new Set<string>();
  for (const { kataId, schoolId } of catalog.kataSchools) {
    const kata = katasById.get(kataId);
    if (kata?.schoolAccess !== KataSchoolAccess.LISTED_SCHOOLS || !schoolsById.has(schoolId)) {
      throw new Error(`Invalid kata school link: ${kataId}/${schoolId}.`);
    }
    katasWithLinks.add(kataId);
  }
  for (const kata of catalog.katas) {
    if (kata.schoolAccess === KataSchoolAccess.LISTED_SCHOOLS) {
      requireReference(katasWithLinks, kata.id, "kata with a listed school");
    }
  }

  for (const school of catalog.schools) {
    const groups = new Set<string>();
    const namedSpells: string[] = [];
    for (const entry of school.startingSpells?.entries ?? []) {
      if (entry.kind === "SPELL") {
        const slug = entry.spellSlug ?? spellNames.get(entry.name);
        requireReference(spellSlugs, slug ?? entry.name, "starting spell");
        namedSpells.push(slug ?? entry.name);
      } else if (entry.kind === "ELEMENT_GROUP") {
        for (const previous of entry.distinctFrom ?? []) {
          requireReference(groups, previous, "earlier spell choice group");
        }
        if (groups.has(entry.key))
          throw new Error(`Duplicate spell group: ${school.slug}/${entry.key}.`);
        groups.add(entry.key);
      }
    }
    uniqueKeys(namedSpells, `starting spells for ${school.slug}`);
  }

  const familyProfileSlugs = new Set(catalog.familyProfiles.map(({ slug }) => slug));
  for (const trait of catalog.characterTraits) {
    const basis = trait.pricing?.basis;
    const parameters = basis?.kind === "SUM" ? basis.parameters : [];
    uniqueKeys(
      parameters.map(({ key }) => key),
      `price parameters for ${trait.slug}`,
    );
    for (const parameter of parameters) {
      uniqueKeys(
        parameter.options.map(({ key }) => key),
        `price options for ${trait.slug}/${parameter.key}`,
      );
      for (const option of parameter.options) {
        for (const slug of option.affiliationSlugs ?? [])
          requireReference(affiliationSlugs, slug, "price option affiliation");
        for (const slug of option.familyProfileSlugs ?? [])
          requireReference(familyProfileSlugs, slug, "price option family profile");
      }
    }
    uniqueKeys(trait.choices?.map(({ key }) => key) ?? [], `choices for ${trait.slug}`);
    for (const { when } of trait.pricing?.modifiers ?? []) {
      for (const slug of when.affiliationSlugs ?? []) {
        requireReference(affiliationSlugs, slug, "price modifier affiliation");
      }
      if (
        when.option &&
        !parameters.some(
          ({ key, options }) =>
            key === when.option?.key && options.some(({ key }) => key === when.option?.value),
        )
      ) {
        throw new Error(`Unknown price modifier option for ${trait.slug}.`);
      }
    }
  }

  return catalog;
}

export const coreCatalog = parseCoreCatalog();
