import type { Prisma } from "../generated/prisma/client";
import { prisma } from "./prisma";
import {
  getSkillInsightBonus,
  getSkillMasteries,
  matchesSkillFilter,
} from "../rules-engine/creation/skill-rules";
import {
  schoolSkillRequirementCriteriaSchema,
  schoolStartingSkillChoicesSchema,
  skillFilterSchema,
  skillRankSchema,
  type SkillFilter,
} from "../rules-engine/creation/skill-schemas";

export async function listSkillOptions(
  filter?: SkillFilter,
  db: Pick<Prisma.TransactionClient, "skill"> = prisma,
) {
  const criteria = skillFilterSchema.parse(filter ?? {});
  const skills = await db.skill.findMany({
    where: { supersededById: null },
    orderBy: { name: "asc" },
    select: { id: true, slug: true, name: true, category: true, group: true, lowUse: true },
  });
  return skills.filter((skill) => matchesSkillFilter(skill, criteria));
}

export async function loadSchoolSkills(
  slug: string,
  db: Pick<Prisma.TransactionClient, "school" | "skill"> = prisma,
) {
  const school = await db.school.findUnique({
    where: { slug },
    select: {
      startingSkills: true,
      prerequisites: true,
      startingSkillChoices: true,
      skillRequirementCriteria: true,
      skillGrants: {
        orderBy: [{ position: "asc" }, { option: "asc" }],
        include: { skill: { include: { emphases: { orderBy: { name: "asc" } } } }, emphasis: true },
      },
      skillRequirements: {
        orderBy: { position: "asc" },
        include: { skill: true, emphasis: true },
      },
    },
  });
  if (!school) return null;
  if (school.startingSkillChoices == null && school.startingSkills != null) {
    throw new Error(`The starting skills of ${slug} require backfilling.`);
  }
  if (
    school.skillRequirementCriteria == null &&
    typeof school.prerequisites === "object" &&
    school.prerequisites !== null &&
    "requirements" in school.prerequisites &&
    typeof school.prerequisites.requirements === "object" &&
    school.prerequisites.requirements !== null &&
    "skills" in school.prerequisites.requirements
  ) {
    throw new Error(`The skill requirements of ${slug} require backfilling.`);
  }
  const choices = schoolStartingSkillChoicesSchema.parse(school.startingSkillChoices ?? []);
  const options = choices.some(({ kind }) => kind === "FILTER")
    ? await listSkillOptions(undefined, db)
    : [];
  return {
    grants: school.skillGrants,
    choices: choices.map((choice) =>
      choice.kind === "FILTER"
        ? {
            ...choice,
            options: options.filter((skill) => matchesSkillFilter(skill, choice.filter)),
          }
        : choice,
    ),
    requirements: school.skillRequirements,
    criteria: schoolSkillRequirementCriteriaSchema.parse(school.skillRequirementCriteria ?? []),
  };
}

export async function loadSkillSheet(acquired: readonly { skillId: string; rank: number }[]) {
  const byId = new Map(acquired.map(({ skillId, rank }) => [skillId, skillRankSchema.parse(rank)]));
  if (byId.size !== acquired.length) throw new Error("Repeated skill on character sheet.");
  const skills = await prisma.skill.findMany({
    where: { id: { in: [...byId.keys()] }, supersededById: null },
    orderBy: { name: "asc" },
    include: { masteries: { orderBy: { rank: "asc" } }, emphases: { orderBy: { name: "asc" } } },
  });
  if (skills.length !== byId.size) throw new Error("Unknown skill on character sheet.");
  const rankedSkills = skills.map((skill) => {
    const rank = byId.get(skill.id);
    if (rank === undefined) throw new Error(`Missing rank for ${skill.slug}.`);
    return { ...skill, rank, unlockedMasteries: getSkillMasteries(skill.masteries, rank) };
  });
  return { skills: rankedSkills, insightBonus: getSkillInsightBonus(rankedSkills) };
}
