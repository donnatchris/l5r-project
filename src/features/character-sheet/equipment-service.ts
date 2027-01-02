import { coreSourcebookId } from "@/rules-engine/sourcebooks";
import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { customSchema, equipmentSchema, inventoryChange } from "@/rules-engine/equipment-schema";
import { startingArmorIndex } from "@/rules-engine/equipment";

type Entry = { id: string; name: string; slug: string };
function matchItem<T extends Entry>(name: string, catalog: T[]) {
  const label = name
    .replace(/^Cheval \((.+)\)$/i, "$1")
    .replace(/^Éventail de guerre$/i, "Éventail de guerre (tessen)");
  const found = catalog.filter(
    (e) =>
      e.slug !== "unarmed" &&
      e.name.localeCompare(label.trim(), "fr", { sensitivity: "accent" }) === 0,
  );
  return found.length === 1 ? found[0] : undefined;
}

export async function grantedItems(
  tx: Prisma.TransactionClient,
  names: string[],
  ids = [coreSourcebookId],
  { atCreation = false } = {},
) {
  const catalog = await tx.equipment.findMany({
    where: { sourcebookId: { in: ids } },
    select: { id: true, slug: true, name: true, category: true },
  });
  const items = names
    .flatMap((name) => (/^daisho$/i.test(name) ? ["Katana", "Wakizashi"] : [name]))
    .map((name) => ({ name, profile: matchItem(name, catalog) }));
  const armorIndex = atCreation ? startingArmorIndex(items) : -1;
  return items.map(({ name, profile }, index) => ({
    name,
    equipmentId: profile?.id,
    equipped: index === armorIndex,
  }));
}

export async function loadEquipment(
  db: Prisma.TransactionClient = prisma,
  ids = [coreSourcebookId],
) {
  const rows = await db.equipment.findMany({
    where: { sourcebookId: { in: ids } },
    orderBy: { name: "asc" },
  });
  return rows.map(({ profile, ...fields }) =>
    equipmentSchema.parse({ ...z.record(z.string(), z.json()).parse(profile), ...fields }),
  );
}

type Stored = {
  id: string;
  name: string;
  notes: string | null;
  quantity: number;
  equipped: boolean;
  equipmentId: string | null;
  custom: unknown;
};
export function resolveInventory(rows: Stored[], catalog: Entry[]) {
  return rows.map(({ custom, ...row }) => ({
    ...row,
    notes: row.notes ?? "",
    custom: customSchema.nullable().parse(custom),
    equipmentId: row.equipmentId ?? (custom ? null : (matchItem(row.name, catalog)?.id ?? null)),
  }));
}

// Inventory writes are independent of the XP draft. Serialize armor swaps on this character.
export async function updateInventory(ownerId: string, characterId: string, input: unknown) {
  const change = inventoryChange.parse(input);
  return prisma.$transaction((tx) => applyInventoryChange(tx, ownerId, characterId, change), {
    isolationLevel: "Serializable",
  });
}

export async function applyInventoryChange(
  tx: Prisma.TransactionClient,
  ownerId: string,
  characterId: string,
  change: z.infer<typeof inventoryChange>,
) {
  const person = await tx.character.findFirstOrThrow({
    where: { id: characterId, ownerId, finalizedAt: { not: null } },
    select: { equipment: true, allowedSourcebookIds: true },
  });
  const current = person.equipment.find((e) => e.id === change.id);
  if (change.id !== null && !current) throw new Error("Objet introuvable.");
  if (change.action === "remove") {
    await tx.characterEquipment.delete({ where: { id: change.id, characterId } });
    return;
  }
  const catalog = await tx.equipment.findMany({
    where: { sourcebookId: { in: person.allowedSourcebookIds } },
    select: { id: true, slug: true, name: true, category: true },
  });
  if (change.action === "save") {
    const { equipmentId, custom, ...fields } = change.item;
    if (equipmentId && !catalog.some((x) => x.id === equipmentId && x.slug !== "unarmed"))
      throw new Error("Profil inconnu.");
    if (custom?.weapon)
      await tx.skill.findUniqueOrThrow({
        where: { slug: custom.weapon.skillSlug, sourcebookId: { in: person.allowedSourcebookIds } },
        select: { id: true },
      });
    const data = { ...fields, equipmentId, custom: custom ?? Prisma.DbNull };
    if (current) {
      const changed =
        current.equipmentId !== equipmentId ||
        !!customSchema.nullable().parse(current.custom)?.armor !== !!custom?.armor;
      await tx.characterEquipment.update({
        where: { id: current.id, characterId },
        data: { ...data, ...(changed && { equipped: false }) },
      });
    } else await tx.characterEquipment.create({ data: { ...data, characterId } });
    return;
  }
  const armorIds = resolveInventory(person.equipment, catalog)
    .filter(
      (i) =>
        i.custom?.armor || catalog.some((c) => c.id === i.equipmentId && c.category === "ARMOR"),
    )
    .map((i) => i.id);
  if (change.equipped && armorIds.includes(change.id)) {
    await tx.characterEquipment.updateMany({
      where: { characterId, id: { in: armorIds }, equipped: true },
      data: { equipped: false },
    });
  }
  await tx.characterEquipment.update({
    where: { id: change.id, characterId },
    data: { equipped: change.equipped },
  });
}
