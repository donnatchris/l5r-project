import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";

export function listSourcebooks() {
  return prisma.sourcebook.findMany({
    orderBy: [{ isCore: "desc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}

export async function validSourcebooks(db: Prisma.TransactionClient, ids: string[]) {
  return (
    ids.length > 0 && (await db.sourcebook.count({ where: { id: { in: ids } } })) === ids.length
  );
}

// Techniques without their own citation inherit their school's source.
export function techniqueSource(ids: string[]) {
  return {
    OR: [
      { sourcebookId: { in: ids } },
      { sourcebookId: null, school: { sourcebookId: { in: ids } } },
    ],
  };
}
