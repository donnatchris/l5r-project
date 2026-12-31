import type { Prisma } from "@/generated/prisma/client";

type CharacterScope = { ownerId: string; id: string } | { ownerId: string; all: true };

export async function deleteCharacters(tx: Prisma.TransactionClient, scope: CharacterScope) {
  const where = "all" in scope ? { ownerId: scope.ownerId } : scope;

  // Les achats et spécialisations référencent le journal d’XP. Leur cascade
  // via CharacterSkill doit se terminer avant celle du journal via Character.
  await tx.characterSkill.deleteMany({ where: { character: where } });
  return tx.character.deleteMany({ where });
}
