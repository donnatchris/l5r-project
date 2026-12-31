"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { z } from "zod";

import { deleteCharacters } from "@/features/character-builder/delete-characters";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function deleteAccount(email: string, password: string) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session || session.user.email !== email) {
    return { error: "Votre session a changé. Rechargez la page avant de continuer." };
  }
  if (!z.string().min(1).max(128).safeParse(password).success) {
    return { error: "Saisissez votre mot de passe actuel." };
  }

  try {
    await auth.api.verifyPassword({ headers: requestHeaders, body: { password } });
  } catch (error) {
    if (error instanceof APIError && error.body?.code === "INVALID_PASSWORD") {
      return { error: "Mot de passe incorrect." };
    }
    return { error: "Vérification impossible. Reconnectez-vous et réessayez." };
  }

  const ownerId = session.user.id;
  await prisma.$transaction(async (tx) => {
    await deleteCharacters(tx, { ownerId, all: true });
    await tx.campaign.deleteMany({ where: { ownerId } });
    await tx.verification.deleteMany({
      where: { identifier: { startsWith: "reset-password:" }, value: ownerId },
    });
    await tx.user.delete({ where: { id: ownerId, email: session.user.email } });
  });

  // Les sessions sont déjà invalidées, même si le nettoyage du cookie échoue.
  await auth.api.signOut({ headers: requestHeaders }).catch(() => undefined);
  return { error: null };
}
