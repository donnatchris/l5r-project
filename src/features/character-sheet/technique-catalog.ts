import { coreSourcebookId } from "@/rules-engine/sourcebooks";
import { techniqueSource } from "@/lib/sourcebooks";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import {
  alternatePaths,
  techniqueInsightRank,
  type LearnedTechnique,
} from "@/rules-engine/progression/techniques";

const replacement = z.object({
  replacementRanks: z.array(z.int().positive()),
  requirements: z.object({ text: z.string() }),
  replaces: z.string(),
});

type Step = {
  school: { id: string; slug: string };
  insightRank: number | null;
  schoolRank: number | null;
};

export async function loadTechniqueCatalog(
  db: Prisma.TransactionClient,
  steps: Step[],
  pendingRank: number | undefined,
  affiliation?: string,
  ids = [coreSourcebookId],
) {
  const paths = Object.keys(alternatePaths).filter((slug) =>
    steps.some(({ school }) => alternatePaths[slug].schools[school.slug]),
  );
  const rows = await db.technique.findMany({
    where: {
      AND: [techniqueSource(ids)],
      OR: [
        { schoolId: { in: steps.map((s) => s.school.id) }, rank: { gt: 1 } },
        {
          school: {
            slug: { in: paths },
            category: "ALTERNATE_PATH",
            playable: true,
            sourcebookId: { in: ids },
          },
        },
      ],
    },
    select: {
      id: true,
      name: true,
      description: true,
      rank: true,
      prerequisites: true,
      sourcePage: true,
      sourcebook: { select: { name: true } },
      school: {
        select: {
          id: true,
          name: true,
          slug: true,
          sourcePageStart: true,
          sourcebook: { select: { name: true } },
          prerequisites: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });
  const result: LearnedTechnique[] = [];
  // Steps are newest first. A school change consumes its entry rank.
  for (const [index, step] of steps.entries()) {
    const until = index === 0 ? pendingRank : steps[index - 1].insightRank;
    for (const row of rows) {
      if (row.prerequisites !== null) continue;
      const path = row.school.id === step.school.id ? undefined : row.school.slug;
      const schoolRank = path ? alternatePaths[path]?.schools[step.school.slug] : row.rank;
      if (!schoolRank) continue;
      const insightRank = techniqueInsightRank(step, schoolRank, until);
      if (insightRank === null) continue;
      let requirements: string | undefined;
      if (path) {
        if (step.school.slug === "toritaka-bushi-school" && affiliation !== "crab-clan") continue;
        if (step.school.slug === "kitsune-shugenja-school" && affiliation !== "mantis-clan")
          continue;
        const rule = replacement.safeParse(row.school.prerequisites);
        if (
          !rule.success ||
          !rule.data.replacementRanks.includes(schoolRank) ||
          (row.rank !== null && row.rank !== schoolRank)
        )
          continue;
        requirements = rule.data.replaces + " · " + rule.data.requirements.text;
      }
      result.push({
        id: row.id,
        name: row.name,
        description: row.description,
        schoolId: step.school.id,
        schoolName: row.school.name,
        insightRank,
        schoolRank,
        ...(path && requirements ? { path, requirements } : {}),
        source: {
          sourcebook: row.sourcebook?.name ?? row.school.sourcebook.name,
          page: row.sourcePage ?? row.school.sourcePageStart,
        },
      });
    }
  }
  return result.sort(
    (a, b) => a.insightRank - b.insightRank || Number(!!a.path) - Number(!!b.path),
  );
}
