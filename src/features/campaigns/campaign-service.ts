import { prisma } from "@/lib/prisma";

export function listCampaigns(ownerId: string) {
  return prisma.campaign.findMany({
    where: { ownerId },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { woundMultiplier: true, id: true, name: true, disadvantageCreditLimit: true },
  });
}
