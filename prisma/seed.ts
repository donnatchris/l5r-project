import "dotenv/config";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type { Prisma } from "../src/generated/prisma/client";
import { togashiId } from "../src/rules-engine/tattoos";
import { z } from "zod";

import { backfillSchoolSkills } from "./backfill-school-skills";
import { frenchCoreCatalog as catalog } from "./data/l5r-4e-core/fr/catalog";
import rawQuestions from "./data/l5r-4e-core/fr/twenty-questions.json";

const questions = z
  .array(z.strictObject({ title: z.string().min(1), description: z.string().min(1) }))
  .length(20)
  .parse(rawQuestions)
  .map((question, index) => ({ ...question, position: index + 1 }));

async function seedTattoos(tx: Prisma.TransactionClient) {
  const school = await tx.school.findUniqueOrThrow({
    where: { id: togashiId },
    select: { additionalOptions: true },
  });
  const options = z.record(z.string(), z.json()).parse(school.additionalOptions);
  const expected = catalog.schools.find((s) => s.id === togashiId)?.additionalOptions?.tattoos;
  if (!expected) throw new Error("Options Togashi absentes.");
  const legacy = !isDeepStrictEqual(options.tattoos, expected);
  if (legacy) {
    // Fingerprint of the original French options, independent of JSONB key order.
    const canonical = JSON.stringify(options.tattoos, (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((key) => [key, v[key]]),
          )
        : v,
    );
    if (
      !canonical ||
      createHash("sha256").update(canonical).digest("hex") !==
        "76d33eefd000199d060bef1f940216379293428065367f64cd82fc8dc0a8c46a"
    )
      throw new Error("Options Togashi divergentes. Import annulé, vérifiez les textes existants.");
  }
  const result = await tx.tattoo.createMany({ data: catalog.tattoos, skipDuplicates: true });
  const saved = await tx.tattoo.findMany({
    where: { id: { in: catalog.tattoos.map((t) => t.id) } },
  });
  for (const row of catalog.tattoos)
    if (
      !isDeepStrictEqual(
        row,
        saved.find((t) => t.id === row.id),
      )
    )
      throw new Error("Tatouage absent ou différent : " + row.slug);
  if (legacy)
    await tx.school.update({
      where: { id: togashiId },
      data: { additionalOptions: { ...options, tattoos: expected } },
    });
  return { table: "Tattoo", fichiers: saved.length, insérés: result.count };
}

async function seedFrenchCatalog() {
  const { prisma } = await import("../src/lib/prisma");

  try {
    if (process.argv.includes("--tattoos")) {
      console.table([await prisma.$transaction(seedTattoos, { isolationLevel: "Serializable" })]);
      return;
    }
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
          await seedTattoos(tx),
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
