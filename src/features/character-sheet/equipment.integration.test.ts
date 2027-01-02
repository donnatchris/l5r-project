import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { inventoryChange } from "@/rules-engine/equipment-schema";

test(
  "Inventaire Docker · dotation, droits, modification, armure et isolation",
  { skip: process.env.TEST_EQUIPMENT !== "1" },
  async (t) => {
    const url = new URL(process.env.DATABASE_URL!);
    assert.equal(url.host, "127.0.0.1:5433");
    assert.equal(url.pathname, "/l5r_test");
    const { prisma } = await import("@/lib/prisma");
    const { loadEquipment, applyInventoryChange, resolveInventory, grantedItems } =
      await import("./equipment-service");
    t.after(() => prisma.$disconnect());
    const rollback = new Error("Fin du test");
    await assert.rejects(
      prisma.$transaction(
        async (tx) => {
          const catalog = await loadEquipment(tx);
          assert.equal(catalog.length, 137);
          const ownerId = randomUUID();
          await tx.user.create({
            data: { id: ownerId, name: "Test", email: ownerId + "@example.invalid" },
          });
          const create = () => tx.character.create({ data: { ownerId, finalizedAt: new Date() } });
          const { id } = await create();
          const second = await create();
          const add = await grantedItems(tx, [
            "Daisho",
            "Armure légère",
            "Armure lourde",
            "Objet inconnu",
          ]);
          assert.equal(add.length, 5);
          await tx.characterEquipment.createMany({
            data: add.map((row) => ({ ...row, characterId: id })),
          });
          const read = async () =>
            resolveInventory(
              await tx.characterEquipment.findMany({ where: { characterId: id } }),
              catalog,
            );
          const rows = await read();
          const light = rows.find((i) => i.name === "Armure légère")!;
          const heavy = rows.find((i) => i.name === "Armure lourde")!;
          assert.ok(light.equipmentId);
          assert.equal(rows.find((i) => i.name === "Objet inconnu")?.equipmentId, null);
          const equip = (who: string, char: string, item: string) =>
            applyInventoryChange(tx, who, char, { action: "equip", id: item, equipped: true });
          await assert.rejects(equip(randomUUID(), id, light.id));
          await assert.rejects(equip(ownerId, second.id, light.id));
          await equip(ownerId, id, light.id);
          await equip(ownerId, id, heavy.id);
          assert.deepEqual(
            (await read()).filter((i) => i.equipped).map((i) => i.id),
            [heavy.id],
          );
          const item = {
            name: "Héritage",
            quantity: 1,
            notes: "Texte",
            equipmentId: null,
            custom: {
              description: "Unique",
              weapon: {
                skillSlug: "kenjutsu",
                attribute: "AGILITY",
                rolled: 2,
                kept: 1,
                addStrength: true,
              },
              effects: [{ label: "Bonus", target: "attack", value: 3, conditional: true }],
            },
          };
          await applyInventoryChange(
            tx,
            ownerId,
            id,
            inventoryChange.parse({ action: "save", item, id: null }),
          );
          const custom = (await read()).find((i) => i.name === item.name)!;
          assert.deepEqual(custom.custom, item.custom);
          await applyInventoryChange(
            tx,
            ownerId,
            id,
            inventoryChange.parse({
              action: "save",
              item: { ...item, quantity: 2 },
              id: custom.id,
            }),
          );
          assert.equal((await read()).find((i) => i.id === custom.id)?.quantity, 2);
          assert.equal(await tx.characterEquipment.count({ where: { characterId: second.id } }), 0);
          throw rollback;
        },
        { timeout: 15000 },
      ),
      (e) => e === rollback,
    );
  },
);
