"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { campaignSettingsSchema } from "@/rules-engine/creation/character-schema";

export async function saveCampaignSettings(
  id: string,
  _previous: string,
  form: FormData,
): Promise<string> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return "Reconnectez-vous pour enregistrer ces paramètres.";
  const limit = form.get("disadvantageCreditLimit");
  const parsed = campaignSettingsSchema.safeParse({
    id,
    woundMultiplier: Number(form.get("woundMultiplier")),
    name: form.get("name"),
    disadvantageCreditLimit:
      typeof limit === "string" && /^\d+$/.test(limit) ? Number(limit) : null,
  });
  if (!parsed.success) return "Vérifiez le nom, le plafond de XP et le niveau d’héroïsme.";
  const { name, disadvantageCreditLimit, woundMultiplier } = parsed.data;
  const ownerId = session.user.id;
  try {
    if (id) {
      const updated = await prisma.campaign.updateMany({
        where: { id, ownerId },
        data: { woundMultiplier, name, disadvantageCreditLimit },
      });
      if (!updated.count) return "Cette campagne est indisponible.";
    } else {
      await prisma.campaign.create({
        data: { ownerId, woundMultiplier, name, disadvantageCreditLimit },
      });
    }
  } catch (error) {
    console.error(
      "Enregistrement de la campagne",
      error instanceof Error ? error.name : "UnknownError",
    );
    return "Les paramètres de campagne sont indisponibles. Réessayez.";
  }
  revalidatePath("/personnages/[id]", "page");
  revalidatePath("/campagnes");
  revalidatePath("/character-builder");
  return "Campagne enregistrée.";
}
