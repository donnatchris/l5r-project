import { isDeepStrictEqual } from "node:util";

import { z } from "zod";

import type { Prisma } from "../../../src/generated/prisma/client";
import {
  schoolSkillRequirementCriteriaSchema,
  schoolStartingSkillChoicesSchema,
  skillCatalogSchema,
  skillRankSchema,
  type SchoolSkillRequirementCriterion,
  type SchoolStartingSkillChoice,
  type SkillFilter,
} from "../../../src/rules-engine/creation/skill-schemas";
import { coreCatalog } from "./catalog";
import { frenchCoreCatalog } from "./fr/catalog";
import files from "./skills.json";

export const skillCatalog = skillCatalogSchema.parse(files);

const skills = skillCatalog.map(({ emphases, masteries, ...skill }) => {
  const skillId = `${skill.sourcebookId}-skill-${skill.slug}`;
  if (!coreCatalog.sourcebooks.some(({ id }) => id === skill.sourcebookId)) {
    throw new Error(`Unknown source for skill ${skill.slug}.`);
  }
  return {
    data: { ...skill, id: skillId },
    emphases: emphases.map((emphasis) => ({
      ...emphasis,
      id: `${skillId}-${emphasis.slug}`,
      skillId,
      sourcebookId: skill.sourcebookId,
    })),
    masteries: masteries.map((mastery) => ({
      ...mastery,
      skillId,
      sourcebookId: skill.sourcebookId,
    })),
  };
});

export const skillSeed = {
  skills: skills.map(({ data }) => data),
  emphases: skills.flatMap(({ emphases }) => emphases),
  masteries: skills.flatMap(({ masteries }) => masteries),
} satisfies {
  skills: Prisma.SkillCreateManyInput[];
  emphases: Prisma.SkillEmphasisCreateManyInput[];
  masteries: Prisma.SkillMasteryAbilityCreateManyInput[];
};

const skillsByName = new Map(skills.map((skill) => [skill.data.originalName, skill]));
// Variants already attested in the school records and matched to the core skill entries.
const skillAliases = new Map([
  ["Jujutsu", "Jiujutsu"],
  ["War Fans", "War Fan"],
  ["Lore: the Sea", "Lore: The Sea"],
]);

function skillReference(name: string, emphasis?: string) {
  const skill = skillsByName.get(skillAliases.get(name) ?? name);
  if (!skill) throw new Error(`Unknown school skill: ${name}.`);
  const linkedEmphasis = skill.emphases.find(({ originalName }) => originalName === emphasis);
  if (emphasis && !linkedEmphasis) throw new Error(`Unknown emphasis: ${name} (${emphasis}).`);
  return { skillId: skill.data.id, emphasisId: linkedEmphasis?.id ?? null };
}

const weaponFilter = { anyOf: [{ group: "WEAPONS" }] } satisfies SkillFilter;
const loreFilter = { anyOf: [{ group: "LORE" }] } satisfies SkillFilter;
const choiceFilters = new Map<string, SkillFilter>([
  ["", {}],
  ["bugei", { anyOf: [{ category: "BUGEI" }] }],
  ["high", { anyOf: [{ category: "HIGH" }] }],
  ["merchant", { anyOf: [{ category: "MERCHANT" }] }],
  ["weapon", weaponFilter],
  ["artisan", { anyOf: [{ group: "ARTISAN" }] }],
  ["lore", loreFilter],
  ["craft", { anyOf: [{ group: "CRAFT" }] }],
  ["non-low", { excludeLow: true }],
  ["bugei or high", { anyOf: [{ category: "BUGEI" }, { category: "HIGH" }] }],
  ["high or bugei", { anyOf: [{ category: "HIGH" }, { category: "BUGEI" }] }],
  ["artisan or perform", { anyOf: [{ group: "ARTISAN" }, { group: "PERFORM" }] }],
  ["merchant or lore", { anyOf: [{ category: "MERCHANT" }, { group: "LORE" }] }],
  ["high or perform", { anyOf: [{ category: "HIGH" }, { group: "PERFORM" }] }],
  ["bugei or low", { anyOf: [{ category: "BUGEI" }, { category: "LOW" }] }],
  [
    "high, bugei, or merchant",
    { anyOf: [{ category: "HIGH" }, { category: "BUGEI" }, { category: "MERCHANT" }] },
  ],
  [
    "high, merchant, or low",
    { anyOf: [{ category: "HIGH" }, { category: "MERCHANT" }, { category: "LOW" }] },
  ],
]);

function getChoiceFilter(text: string): SkillFilter {
  const match = /^(?:two ranks in )?any (?:one|two|three|[12])\s*(.*?)\s*skills?$/i.exec(text);
  const filter = match && choiceFilters.get(match[1].toLowerCase());
  if (!filter) throw new Error(`Unrecognized school skill choice: ${text}.`);
  return filter;
}

type CatalogSchool = (typeof coreCatalog.schools)[number];

export function compileSchoolSkills(school: CatalogSchool, displaySchool: CatalogSchool) {
  const schoolId = school.id;
  const grants: Prisma.SchoolStartingSkillCreateManyInput[] = [];
  const requirements: Prisma.SchoolSkillRequirementCreateManyInput[] = [];
  const choices: SchoolStartingSkillChoice[] = [];
  const criteria: SchoolSkillRequirementCriterion[] = [];

  for (const [position, entry] of (school.startingSkills?.entries ?? []).entries()) {
    if (entry.kind === "SKILL") {
      grants.push({
        schoolId,
        position,
        option: 0,
        rank: skillRankSchema.parse(entry.rank),
        ...skillReference(entry.name, entry.emphasis),
      });
      continue;
    }
    if (entry.kind === "CHOICE") {
      choices.push({
        kind: "FILTER",
        position,
        count: entry.count,
        rank: entry.rank ?? 1,
        filter: getChoiceFilter(entry.text),
      });
      continue;
    }

    switch (entry.text) {
      case "Lore (pick one)":
        choices.push({ kind: "FILTER", position, count: 1, rank: 1, filter: loreFilter });
        break;
      case "Theology (pick an Emphasis)":
        grants.push({
          schoolId,
          position,
          option: 0,
          rank: 1,
          ...skillReference("Theology"),
        });
        choices.push({ kind: "EMPHASIS", position });
        break;
      case "Lore: Maho (may replace with Lore: Kolat after the Clan War era)": {
        grants.push(
          { schoolId, position, option: 0, rank: 1, ...skillReference("Lore: Maho") },
          { schoolId, position, option: 1, rank: 1, ...skillReference("Lore: Kolat") },
        );
        const localized = displaySchool.startingSkills?.entries[position];
        if (localized?.kind !== "SOURCE_TEXT")
          throw new Error(`Missing localized choice for ${school.slug}.`);
        choices.push({ kind: "MANUAL", position, text: localized.text });
        break;
      }
      default:
        throw new Error(`Unrecognized school skill text for ${school.slug}: ${entry.text}.`);
    }
  }

  const skillsText = school.prerequisites?.requirements?.skills;
  for (const [position, text] of (skillsText?.split(", ") ?? []).entries()) {
    if (text === "four Weapon Skills at Rank 3") {
      criteria.push({ position, minRank: 3, count: 4, filter: weaponFilter });
      continue;
    }
    const match = /^(.+) ([1-9]|10)$/.exec(text);
    if (!match)
      throw new Error(`Unrecognized school skill requirement for ${school.slug}: ${text}.`);
    requirements.push({
      schoolId,
      position,
      minRank: skillRankSchema.parse(Number(match[2])),
      ...skillReference(match[1]),
    });
  }

  return {
    grants,
    requirements,
    choices: schoolStartingSkillChoicesSchema.parse(choices),
    criteria: schoolSkillRequirementCriteriaSchema.parse(criteria),
  };
}

export const schoolSkillImports = coreCatalog.schools.map((school) => {
  const localized = frenchCoreCatalog.schools.find(({ id }) => id === school.id);
  if (!localized || localized.slug !== school.slug)
    throw new Error(`Missing localized school: ${school.slug}.`);
  return { english: school, french: localized };
});

export function getSchoolSkillImport(
  stored: { id: string; startingSkills: unknown; prerequisites: unknown },
  versions: (typeof schoolSkillImports)[number],
) {
  const { english, french } = versions;
  const starting = z
    .object({ entries: z.array(z.unknown()) })
    .nullable()
    .parse(stored.startingSkills ?? null);
  const prerequisites = z
    .object({
      requirements: z.object({ skills: z.string().optional() }).optional(),
    })
    .nullable()
    .parse(stored.prerequisites ?? null);
  function matches(version: CatalogSchool) {
    return (
      isDeepStrictEqual(starting?.entries, version.startingSkills?.entries) &&
      isDeepStrictEqual(
        prerequisites?.requirements?.skills,
        version.prerequisites?.requirements?.skills,
      )
    );
  }
  const localized = [french, english].find(matches);
  if (!localized)
    throw new Error(`Verify the existing skill data for ${english.slug} before backfilling.`);
  return compileSchoolSkills(english, localized);
}
