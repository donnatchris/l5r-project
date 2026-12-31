"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { deleteCharacters } from "@/features/character-builder/delete-characters";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function deleteCharacter(characterId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "Votre session a expiré. Reconnectez-vous." };

  const id = z.string().min(1).max(128).safeParse(characterId);
  if (!id.success) return { error: "Identifiant de personnage invalide." };

  const { count } = await prisma.$transaction((tx) =>
    deleteCharacters(tx, { id: id.data, ownerId: session.user.id }),
  );

  revalidatePath("/personnages");
  return { error: count ? null : "Ce personnage n’est plus disponible." };
}
