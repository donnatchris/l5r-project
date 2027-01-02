"use server";

import { allowedSourcebooksSchema } from "@/rules-engine/sourcebooks";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { originSchema, saveRequestSchema } from "@/rules-engine/creation/character-schema";
import { loadTrainingOptions, loadOriginCatalog } from "./catalog-service";
import { saveCharacter } from "./character-service";

export async function fetchOrigins(input: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Session expirée.");
  return loadOriginCatalog(allowedSourcebooksSchema.parse(input));
}

export async function fetchCreationOptions(input: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return { ok: false as const, message: "Reconnectez-vous pour charger les options." };
  const origin = z
    .strictObject({ origin: originSchema, ids: allowedSourcebooksSchema })
    .safeParse(input);
  if (!origin.success) return { ok: false as const, message: "Vérifiez les choix d’origine." };
  try {
    const catalog = await loadTrainingOptions(
      await loadOriginCatalog(origin.data.ids),
      origin.data.origin,
      origin.data.ids,
    );
    if (!catalog)
      return { ok: false as const, message: "Cette origine ne permet pas de charger les options." };
    return { ok: true as const, catalog };
  } catch (error) {
    console.error(
      "Chargement du catalogue de création",
      error instanceof Error ? error.name : "UnknownError",
    );
    return { ok: false as const, message: "Le catalogue est indisponible. Réessayez." };
  }
}

export async function saveCharacterAction(input: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return { ok: false as const, issues: ["Reconnectez-vous pour enregistrer le personnage."] };
  const request = saveRequestSchema.safeParse(input);
  if (!request.success)
    return { ok: false as const, issues: ["Les données saisies sont invalides."] };
  try {
    const result = await saveCharacter(session.user.id, request.data);
    if (result.ok) revalidatePath("/personnages");
    return result;
  } catch (error) {
    console.error(
      "Enregistrement du personnage",
      error instanceof Error ? error.name : "UnknownError",
    );
    return {
      ok: false as const,
      issues: ["L’enregistrement est indisponible. Réessayez dans quelques instants."],
    };
  }
}
