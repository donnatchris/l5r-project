import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { coreSourcebookId, allowedSourcebooksSchema } from "@/rules-engine/sourcebooks";
import { healthChangeSchema } from "@/rules-engine/wounds";
import { draftSchema, emptyDraft } from "@/rules-engine/creation/character-schema";

test("Création et configuration demandent au moins une source, sans doublons", () => {
  for (const ids of [[], [coreSourcebookId, coreSourcebookId], [""]]) {
    assert.equal(
      draftSchema.safeParse({ ...emptyDraft, allowedSourcebookIds: ids }).success,
      false,
    );
    assert.equal(
      healthChangeSchema.safeParse({ woundMultiplier: null, allowedSourcebookIds: ids }).success,
      false,
    );
  }
  assert.ok(allowedSourcebooksSchema.safeParse([coreSourcebookId, "supplement"]).success);
});

test(
  "Les catalogues ordinaires respectent les sources sélectionnées et l’ajout libre inclut les autres sources",
  { skip: process.env.TEST_SOURCES !== "1" },
  async (t) => {
    const url = new URL(process.env.DATABASE_URL!);
    assert.equal(url.host, "127.0.0.1:5433");
    assert.equal(url.pathname, "/l5r_test");
    const { prisma } = await import("@/lib/prisma");
    t.after(() => prisma.$disconnect());
    const { validSourcebooks } = await import("@/lib/sourcebooks");
    const { freeCatalog } = await import("./free-catalog");
    const { sheetSkillOptions } = await import("./sheet-service");
    const {
      loadSpellCatalog,
      loadKataCatalog,
      loadKihoCatalog,
      loadTattooCatalog,
      loadTraitCatalog,
    } = await import("../character-builder/catalog-service");
    const { loadEquipment } = await import("./equipment-service");
    const rollback = new Error("Annulation du test");
    await assert.rejects(
      prisma.$transaction(
        async (tx) => {
          const id = randomUUID();
          const both = [coreSourcebookId, id];
          assert.equal(await validSourcebooks(tx, both), false);
          await tx.sourcebook.create({ data: { id, slug: id, name: "Test" } });
          assert.ok(await validSourcebooks(tx, both));
          const spell = await tx.spell.findFirstOrThrow({
            where: { sourcebookId: coreSourcebookId },
          });
          await tx.spell.update({ where: { id: spell.id }, data: { sourcebookId: id } });
          assert.ok(!(await loadSpellCatalog(tx)).some((s) => s.id === spell.id));
          assert.ok((await loadSpellCatalog(tx, both)).some((s) => s.id === spell.id));
          assert.ok((await freeCatalog(tx, "spell")).some((s) => s.id === spell.id));
          assert.equal((await freeCatalog(tx, "spell", [spell.id])).length, 1);
          const tattoo = await tx.tattoo.findFirstOrThrow({
            where: { sourcebookId: coreSourcebookId },
          });
          await tx.tattoo.update({ where: { id: tattoo.id }, data: { sourcebookId: id } });
          assert.ok(!(await loadTattooCatalog(tx)).some((t) => t.id === tattoo.id));
          assert.ok(
            (await loadTattooCatalog(tx, [coreSourcebookId], [tattoo.id])).some(
              (t) => t.id === tattoo.id,
            ),
          );
          for (const load of [
            loadKihoCatalog,
            loadKataCatalog,
            loadTraitCatalog,
            sheetSkillOptions,
            loadEquipment,
          ]) {
            assert.equal((await load(tx, [id])).length, 0);
            assert.ok((await load(tx, both)).length);
          }
          throw rollback;
        },
        { timeout: 15000 },
      ),
      (error) => error === rollback,
    );
  },
);
