"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { stepSchema } from "@/rules-engine/progression/sheet-draft";

import {
  changeSpellSlotSchema,
  saveSheetSchema,
  spendSpellCastSchema,
  type SheetEditResult,
} from "./schemas";
import { changeSpellSlot, changeVoidPoints, saveSheet, spendSpellCast } from "./sheet-service";

export async function saveSheetAction(id: string, input: unknown): Promise<SheetEditResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "Reconnectez-vous pour enregistrer la fiche." };

  const request = saveSheetSchema.safeParse(input);
  if (!request.success) return { error: "Vérifiez les données du brouillon." };
  try {
    const result = await saveSheet(session.user.id, id, request.data);
    if (!result.error) {
      revalidatePath(`/personnages/${id}`);
      revalidatePath(`/personnages/${id}/progression`);
      if (request.data.draft.name !== undefined) revalidatePath("/personnages");
    }
    return result;
  } catch (error) {
    console.error(
      "Enregistrement de la fiche",
      error instanceof Error ? error.name : "UnknownError",
    );
    return { error: "L’enregistrement a échoué. Votre brouillon est toujours ouvert." };
  }
}

export async function changeVoidPointsAction(id: string, input: unknown): Promise<SheetEditResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "Reconnectez-vous pour modifier les points de Vide." };

  const delta = stepSchema.safeParse(input);
  if (!delta.success) return { error: "Vérifiez la modification des points de Vide." };
  try {
    const result = await changeVoidPoints(session.user.id, id, delta.data);
    if (!result.error) revalidatePath(`/personnages/${id}`);
    return result;
  } catch (error) {
    console.error(
      "Modification des points de Vide",
      error instanceof Error ? error.name : "UnknownError",
    );
    return { error: "Les points de Vide n’ont pas pu être modifiés. Réessayez." };
  }
}

export async function changeSpellSlotAction(id: string, input: unknown): Promise<SheetEditResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "Reconnectez-vous pour modifier les emplacements de sorts." };

  const request = changeSpellSlotSchema.safeParse(input);
  if (!request.success) return { error: "Vérifiez l’emplacement de sort." };

  try {
    const result = await changeSpellSlot(session.user.id, id, request.data);
    if (!result.error) revalidatePath(`/personnages/${id}`);
    return result;
  } catch (error) {
    console.error(
      "Modification d’un emplacement de sort",
      error instanceof Error ? error.name : "UnknownError",
    );
    return { error: "L’emplacement de sort n’a pas pu être modifié. Réessayez." };
  }
}

export async function spendSpellCastAction(id: string, input: unknown): Promise<SheetEditResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "Reconnectez-vous pour lancer ce sort." };

  const request = spendSpellCastSchema.safeParse(input);
  if (!request.success) return { error: "Vérifiez la réserve choisie pour ce sort." };

  try {
    const result = await spendSpellCast(session.user.id, id, request.data);
    revalidatePath(`/personnages/${id}`);
    return result;
  } catch (error) {
    console.error(
      "Dépense pour un jet d’incantation",
      error instanceof Error ? error.name : "UnknownError",
    );
    return {
      error: "Dépense non confirmée. Vérifiez les ressources sur la fiche avant de réessayer.",
    };
  }
}
