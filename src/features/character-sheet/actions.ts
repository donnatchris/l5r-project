"use server";

import { updateInventory } from "./equipment-service";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { freeCatalog } from "./free-catalog";
import { freeKindSchema, stepSchema } from "@/rules-engine/progression/sheet-draft";

import {
  changeSpellSlotSchema,
  currencyChangeSchema,
  currentInitiativeSchema,
  saveSheetSchema,
  spendSpellCastSchema,
  type SheetEditResult,
} from "./schemas";
import { healthChangeSchema } from "@/rules-engine/wounds";
import {
  changeHealth,
  changeSpellSlot,
  changeVoidPoints,
  setCurrency,
  setCurrentInitiative,
  saveSheet,
  spendSpellCast,
} from "./sheet-service";

export async function freeCatalogAction(id: string, input: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Session expirée.");
  const kind = freeKindSchema.parse(input);
  if (typeof id !== "string" || !id) throw new Error("Fiche invalide.");
  const character = await prisma.character.findFirst({
    where: { id, ownerId: session.user.id, finalizedAt: { not: null }, allowFreeAdditions: true },
    select: { id: true },
  });
  if (!character) throw new Error("Ajout libre indisponible.");
  return freeCatalog(prisma, kind);
}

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

export async function setCurrencyAction(id: string, input: unknown): Promise<SheetEditResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "Reconnectez-vous pour modifier votre argent." };
  const change = currencyChangeSchema.safeParse(input);
  if (!change.success) return { error: "Montant ou monnaie invalide." };
  try {
    const result = await setCurrency(session.user.id, id, change.data);
    if (!result.error) revalidatePath(`/personnages/${id}`);
    return result;
  } catch {
    return { error: "Montant non enregistré. Réessayez." };
  }
}

export async function setCurrentInitiativeAction(
  id: string,
  input: unknown,
): Promise<SheetEditResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "Reconnectez-vous pour modifier l’initiative." };
  const score = currentInitiativeSchema.safeParse(input);
  if (!score.success) return { error: "Saisissez un entier ou videz la case." };
  try {
    const result = await setCurrentInitiative(session.user.id, id, score.data);
    if (!result.error) revalidatePath(`/personnages/${id}`);
    return result;
  } catch {
    return { error: "Impossible d’enregistrer l’initiative. Réessayez." };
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

export async function changeHealthAction(id: string, input: unknown): Promise<SheetEditResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "Reconnectez-vous pour modifier la fiche." };
  const request = healthChangeSchema.safeParse(input);
  if (!request.success) return { error: "Vérifiez les paramètres de la fiche." };
  try {
    const result = await changeHealth(session.user.id, id, request.data);
    if (!result.error && "allowedSourcebookIds" in request.data)
      revalidatePath(`/personnages/${id}/progression`);
    if (!result.error) revalidatePath(`/personnages/${id}`);
    return result;
  } catch (error) {
    console.error("Modification de la santé", error instanceof Error ? error.name : "UnknownError");
    return { error: "La modification n’a pas pu être enregistrée. Réessayez." };
  }
}

export async function equipmentAction(id: string, input: unknown): Promise<SheetEditResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || !id || typeof id !== "string") return { error: "Fiche indisponible." };
  try {
    await updateInventory(session.user.id, id, input);
    revalidatePath(`/personnages/${id}`);
    return {};
  } catch {
    return { error: "Modification impossible. Vérifiez l’objet et réessayez." };
  }
}
