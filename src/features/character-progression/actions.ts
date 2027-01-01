"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { traitAcquisitionSchema } from "@/rules-engine/progression/trait-acquisition";
import { sheetTraitOptions, acquireTrait, trainForSchool } from "./trait-service";

export async function acquireTraitAction(id: string, input: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return ["Reconnectez-vous pour enregistrer cette acquisition."];
  const acquisition = traitAcquisitionSchema.safeParse(input);
  if (!acquisition.success) return ["Vérifiez les données de l’acquisition."];
  try {
    const issues = await acquireTrait(session.user.id, id, acquisition.data);
    if (!issues.length) revalidatePath(`/personnages/${id}`);
    return issues;
  } catch (error) {
    console.error("Acquisition en campagne", error instanceof Error ? error.name : "UnknownError");
    return ["L’acquisition est indisponible. Réessayez."];
  }
}

export async function trainForSchoolAction(id: string, skillId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return ["Reconnectez-vous pour enregistrer l’entraînement."];
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/.test(skillId)) return ["Choisissez une compétence."];
  try {
    const issues = await trainForSchool(session.user.id, id, skillId);
    if (!issues.length) {
      revalidatePath(`/personnages/${id}`);
      revalidatePath(`/personnages/${id}/progression`);
    }
    return issues;
  } catch (error) {
    console.error("Entraînement en campagne", error instanceof Error ? error.name : "UnknownError");
    return ["L’entraînement est indisponible. Réessayez."];
  }
}

export async function sheetTraitOptionsAction(id: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || typeof id !== "string" || !id) throw new Error("Fiche indisponible.");
  return sheetTraitOptions(session.user.id, id);
}
