import { techniqueSource } from "@/lib/sourcebooks";
import type { Prisma } from "@/generated/prisma/client";
import type { FreeKind } from "@/rules-engine/progression/sheet-draft";

const identity = { id: true, slug: true, name: true, description: true } as const;
const printed = {
  ...identity,
  masteryLevel: true,
  sourcebook: { select: { name: true } },
  sourcePageStart: true,
  sourcePageEnd: true,
} as const;

function printedOption<T extends Prisma.SpellGetPayload<{ select: typeof printed }>>({
  sourcebook,
  sourcePageStart,
  sourcePageEnd,
  ...entry
}: T) {
  return {
    ...entry,
    source: {
      sourcebook: sourcebook.name,
      page: sourcePageStart,
      endPage: sourcePageEnd ?? undefined,
    },
  };
}

export async function freeCatalog(
  db: Prisma.TransactionClient,
  kind: FreeKind,
  ids?: string[],
  sources?: string[],
) {
  const byId = ids ? { id: { in: ids } } : {};
  const query = {
    where: { ...byId, ...(sources && { sourcebookId: { in: sources } }) },
    orderBy: { name: "asc" },
  } as const;
  if (kind === "spell") {
    const rows = await db.spell.findMany({ ...query, select: { ...printed, rings: true } });
    return rows.map((row) => ({ ...printedOption(row), kind }));
  }
  if (kind === "tattoo") {
    const rows = await db.tattoo.findMany({
      ...query,
      select: { ...identity, sourcePage: true, sourcebook: printed.sourcebook },
    });
    return rows.map(({ sourcebook, sourcePage, ...entry }) => ({
      ...entry,
      kind,
      source: { sourcebook: sourcebook.name, page: sourcePage },
    }));
  }
  if (kind === "kiho") {
    const rows = await db.kiho.findMany({
      ...query,
      select: { ...printed, ring: true, type: true, atemi: true },
    });
    return rows.map((row) => ({ ...printedOption(row), kind }));
  }
  if (kind === "kata") {
    const rows = await db.kata.findMany({ ...query, select: { ...printed, ring: true } });
    return rows.map((row) => ({ ...printedOption(row), kind }));
  }
  const rows = await db.technique.findMany({
    ...query,
    where: { ...byId, ...(sources && techniqueSource(sources)) },
    select: {
      ...identity,
      rank: true,
      sourcePage: true,
      sourcebook: printed.sourcebook,
      school: { select: { name: true, sourcePageStart: true, sourcebook: printed.sourcebook } },
    },
  });
  return rows.map(({ school, sourcebook, sourcePage, ...entry }) => ({
    ...entry,
    kind,
    schoolName: school.name,
    source: {
      sourcebook: sourcebook?.name ?? school.sourcebook.name,
      page: sourcePage ?? school.sourcePageStart,
    },
  }));
}

export type FreeOption = Awaited<ReturnType<typeof freeCatalog>>[number];
