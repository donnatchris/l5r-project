import { isDeepStrictEqual } from "node:util";

import type { Prisma } from "../src/generated/prisma/client";
import {
  getSchoolSkillImport,
  schoolSkillImports,
  skillSeed,
} from "./data/l5r-4e-core/skill-catalog";

export async function backfillSchoolSkills(tx: Prisma.TransactionClient) {
  const skills = await tx.skill.createMany({ data: skillSeed.skills, skipDuplicates: true });
  const emphases = await tx.skillEmphasis.createMany({
    data: skillSeed.emphases,
    skipDuplicates: true,
  });
  const masteries = await tx.skillMasteryAbility.createMany({
    data: skillSeed.masteries,
    skipDuplicates: true,
  });

  const schools = await tx.school.findMany({
    where: { id: { in: schoolSkillImports.map(({ english }) => english.id) } },
    select: {
      id: true,
      slug: true,
      startingSkills: true,
      prerequisites: true,
      startingSkillChoices: true,
      skillRequirementCriteria: true,
      skillGrants: { orderBy: [{ position: "asc" }, { option: "asc" }] },
      skillRequirements: { orderBy: { position: "asc" } },
    },
  });
  const byId = new Map(schools.map((school) => [school.id, school]));
  const additions = [];
  for (const versions of schoolSkillImports) {
    const { english } = versions;
    const school = byId.get(english.id);
    if (!school || school.slug !== english.slug)
      throw new Error(`Missing school for skill backfill: ${english.slug}.`);

    // Existing normalized data is authoritative once this school has been backfilled.
    if (school.startingSkillChoices !== null && school.skillRequirementCriteria !== null) continue;
    const expected = getSchoolSkillImport(school, versions);
    if (
      (school.startingSkillChoices !== null &&
        !isDeepStrictEqual(school.startingSkillChoices, expected.choices)) ||
      (school.skillRequirementCriteria !== null &&
        !isDeepStrictEqual(school.skillRequirementCriteria, expected.criteria))
    ) {
      throw new Error(`Conflicting skill choice data for ${school.slug}.`);
    }
    const grants = expected.grants.filter((grant) => {
      const row = school.skillGrants.find(
        ({ position, option }) => position === grant.position && option === grant.option,
      );
      if (row && !isDeepStrictEqual(row, grant))
        throw new Error(
          `Conflicting starting skill in ${school.slug} at position ${grant.position}.`,
        );
      return !row;
    });
    const requirements = expected.requirements.filter((requirement) => {
      const row = school.skillRequirements.find(
        ({ position }) => position === requirement.position,
      );
      if (row && !isDeepStrictEqual(row, requirement))
        throw new Error(
          `Conflicting skill requirement in ${school.slug} at position ${requirement.position}.`,
        );
      return !row;
    });
    if (
      school.skillGrants.length + grants.length !== expected.grants.length ||
      school.skillRequirements.length + requirements.length !== expected.requirements.length
    ) {
      throw new Error(`Unexpected existing skill relations in ${school.slug}.`);
    }
    additions.push({
      id: school.id,
      grants,
      requirements,
      choices: expected.choices,
      criteria: expected.criteria,
    });
  }

  const grants = await tx.schoolStartingSkill.createMany({
    data: additions.flatMap((school) => school.grants),
  });
  const requirements = await tx.schoolSkillRequirement.createMany({
    data: additions.flatMap((school) => school.requirements),
  });
  for (const { id, choices, criteria } of additions) {
    await tx.school.update({
      where: { id },
      data: { startingSkillChoices: choices, skillRequirementCriteria: criteria },
      select: { id: true },
    });
  }

  return [
    { table: "Skill", fichiers: skillSeed.skills.length, insérés: skills.count },
    { table: "SkillEmphasis", fichiers: skillSeed.emphases.length, insérés: emphases.count },
    {
      table: "SkillMasteryAbility",
      fichiers: skillSeed.masteries.length,
      insérés: masteries.count,
    },
    { table: "SchoolStartingSkill", insérés: grants.count },
    { table: "SchoolSkillRequirement", insérés: requirements.count },
  ];
}
