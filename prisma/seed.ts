import "dotenv/config";
import { z } from "zod";

import { backfillSchoolSkills } from "./backfill-school-skills";
import { frenchCoreCatalog as catalog } from "./data/l5r-4e-core/fr/catalog";
import rawQuestions from "./data/l5r-4e-core/fr/twenty-questions.json";

const questions = z
  .array(z.strictObject({ title: z.string().min(1), description: z.string().min(1) }))
  .length(20)
  .parse(rawQuestions)
  .map((question, index) => ({ ...question, position: index + 1 }));

async function seedFrenchCatalog() {
  const { prisma } = await import("../src/lib/prisma");

  try {
    if (process.argv.includes("--kihos")) {
      const { count } = await prisma.kiho.createMany({ data: catalog.kihos, skipDuplicates: true });
      const saved = await prisma.kiho.findMany({
        where: { id: { in: catalog.kihos.map((k) => k.id) } },
      });
      for (const row of catalog.kihos) {
        const stored = saved.find((k) => k.id === row.id);
        if (
          !stored ||
          Object.entries(row).some(([key, value]) => stored[key as keyof typeof stored] !== value)
        )
          throw new Error("Kiho absent ou différent : " + row.slug);
      }
      console.log(count + " kiho insérés, " + saved.length + " vérifiés.");
      return;
    }
    const rows = await prisma.$transaction(
      async (tx) => {
        const [
          books,
          factions,
          lineages,
          profiles,
          schoolRows,
          schoolLinks,
          profileLinks,
          techniqueRows,
          spellRows,
          kihoRows,
          kataRows,
          kataSchoolRows,
          traitRows,
        ] = [
          await tx.sourcebook.createMany({ data: catalog.sourcebooks, skipDuplicates: true }),
          await tx.affiliation.createMany({ data: catalog.affiliations, skipDuplicates: true }),
          await tx.family.createMany({ data: catalog.families, skipDuplicates: true }),
          await tx.familyProfile.createMany({ data: catalog.familyProfiles, skipDuplicates: true }),
          await tx.school.createMany({ data: catalog.schools, skipDuplicates: true }),
          await tx.schoolAffiliation.createMany({
            data: catalog.schoolAffiliations,
            skipDuplicates: true,
          }),
          await tx.schoolFamilyProfile.createMany({
            data: catalog.schoolFamilyProfiles,
            skipDuplicates: true,
          }),
          await tx.technique.createMany({ data: catalog.techniques, skipDuplicates: true }),
          await tx.spell.createMany({ data: catalog.spells, skipDuplicates: true }),
          await tx.kiho.createMany({ data: catalog.kihos, skipDuplicates: true }),
          await tx.kata.createMany({ data: catalog.katas, skipDuplicates: true }),
          await tx.kataSchool.createMany({ data: catalog.kataSchools, skipDuplicates: true }),
          await tx.characterTrait.createMany({
            data: catalog.characterTraits,
            skipDuplicates: true,
          }),
        ];

        const questionRows = await tx.characterQuestion.createMany({
          data: questions,
          skipDuplicates: true,
        });

        return [
          { table: "Sourcebook", fichiers: catalog.sourcebooks.length, insérés: books.count },
          { table: "Affiliation", fichiers: catalog.affiliations.length, insérés: factions.count },
          { table: "Family", fichiers: catalog.families.length, insérés: lineages.count },
          {
            table: "FamilyProfile",
            fichiers: catalog.familyProfiles.length,
            insérés: profiles.count,
          },
          { table: "School", fichiers: catalog.schools.length, insérés: schoolRows.count },
          {
            table: "SchoolAffiliation",
            fichiers: catalog.schoolAffiliations.length,
            insérés: schoolLinks.count,
          },
          {
            table: "SchoolFamilyProfile",
            fichiers: catalog.schoolFamilyProfiles.length,
            insérés: profileLinks.count,
          },
          { table: "Technique", fichiers: catalog.techniques.length, insérés: techniqueRows.count },
          { table: "Spell", fichiers: catalog.spells.length, insérés: spellRows.count },
          { table: "Kiho", fichiers: catalog.kihos.length, insérés: kihoRows.count },
          { table: "Kata", fichiers: catalog.katas.length, insérés: kataRows.count },
          {
            table: "KataSchool",
            fichiers: catalog.kataSchools.length,
            insérés: kataSchoolRows.count,
          },
          {
            table: "CharacterTrait",
            fichiers: catalog.characterTraits.length,
            insérés: traitRows.count,
          },
          {
            table: "CharacterQuestion",
            fichiers: questions.length,
            insérés: questionRows.count,
          },
          ...(await backfillSchoolSkills(tx)),
        ];
      },
      { timeout: 60_000, isolationLevel: "Serializable" },
    );
    console.table(rows);
  } finally {
    await prisma.$disconnect();
  }
}

seedFrenchCatalog().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
