import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { emptyDraft } from "@/rules-engine/creation/character-schema";
import { actionDamage } from "@/rules-engine/combat-actions";

test(
  "Combat et Sorts · une seule dépense par incantation, aucune pour les dégâts",
  { skip: process.env.TEST_COMBAT !== "1" },
  async (t) => {
    const url = new URL(process.env.DATABASE_URL!);
    assert.equal(url.host, "127.0.0.1:5433");
    assert.equal(url.pathname, "/l5r_test");
    const { prisma } = await import("@/lib/prisma");
    t.after(() => prisma.$disconnect());
    const { applySpellCast } = await import("./sheet-service");
    const { readCharacter, finalSnapshotSchema } =
      await import("../character-builder/character-service");
    const rollback = new Error("Fin du test");
    await assert.rejects(
      prisma.$transaction(
        async (tx) => {
          const ownerId = randomUUID();
          const spellId = "l5r-4e-core-spell-tempest-of-air";
          await tx.user.create({
            data: { id: ownerId, name: "Test", email: ownerId + "@example.invalid" },
          });
          const rings = { AIR: 2, VOID: 2, FIRE: 2, WATER: 2, EARTH: 2 };
          const data = finalSnapshotSchema.parse({
            draft: { version: 1, choices: emptyDraft, agreement: null },
            summary: {
              attributes: {},
              rings,
              insight: 100,
              insightRank: 1,
              remaining: 0,
              skills: [],
              techniques: [],
              traits: [],
              spells: [],
              katas: [],
            },
            sources: [],
          });
          const { id } = await tx.character.create({
            data: {
              ownerId,
              finalizedAt: new Date(),
              voidPoints: 2,
              spells: { create: { spellId } },
              rulesSnapshot: { create: { schemaVersion: 1, data } },
            },
          });
          async function read() {
            const character = await readCharacter(ownerId, id, tx);
            assert.ok(character);
            return character;
          }
          const before = await read();
          assert.equal(before.combatActions.length, 1);
          const [tempest] = before.combatActions;
          assert.ok(tempest.kind === "spell");
          assert.equal(tempest.page, 167);
          assert.deepEqual(before.spellSlotUses, []);
          const cast = { spellId, element: "AIR", slotRing: "AIR", useVoid: false } as const;
          assert.ok((await applySpellCast(tx, randomUUID(), id, cast)).error);
          assert.ok((await applySpellCast(tx, ownerId, id, { ...cast, slotRing: "EARTH" })).error);
          assert.deepEqual(await applySpellCast(tx, ownerId, id, cast), {});
          assert.equal((await read()).spellSlotUses.length, 1);
          assert.equal(
            actionDamage(tempest, {
              actions: before.combatActions,
              rings,
              schoolRanks: {},
              activeTattoos: [],
            })?.notation,
            "1g1",
          );

          const after = await read();
          assert.deepEqual(after.spellSlotUses, [{ ring: "AIR", position: 1 }]);
          assert.equal(after.voidPoints, 2);
          assert.deepEqual(
            await applySpellCast(tx, ownerId, id, { ...cast, slotRing: "VOID", useVoid: true }),
            {},
          );
          const last = await read();
          assert.equal(last.voidPoints, 1);
          assert.equal(last.spellSlotUses.length, 2);
          assert.equal(before.summary?.rings.AIR, 2);
          assert.deepEqual(await applySpellCast(tx, ownerId, id, cast), {});
          assert.ok((await applySpellCast(tx, ownerId, id, cast)).error);
          assert.equal((await read()).spellSlotUses.length, 3);
          throw rollback;
        },
        { timeout: 20000 },
      ),
      (err) => err === rollback,
    );
  },
);
