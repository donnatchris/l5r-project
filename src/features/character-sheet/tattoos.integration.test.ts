import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { emptyDraft } from "@/rules-engine/creation/character-schema";
import { togashiId } from "@/rules-engine/tattoos";
import {
  emptySheetDraft,
  sheetDraftSchema,
  type SheetDraft,
} from "@/rules-engine/progression/sheet-draft";

// Run against a freshly migrated and seeded disposable local database.
test(
  "Togashi — création, concurrence, progression et suivi transactionnel",
  { skip: process.env.TEST_TATTOOS !== "1" },
  async (t) => {
    assert.match(process.env.DATABASE_URL ?? "", /^postgresql:\/\/[^/]*@127\.0\.0\.1:\d+\/\w+$/);
    const { prisma } = await import("@/lib/prisma");
    t.after(() => prisma.$disconnect());
    const { saveCharacter, readCharacter } = await import("../character-builder/character-service");
    const { saveSheet } = await import("./sheet-service");
    const owner = randomUUID(),
      id = randomUUID();
    await prisma.user.create({
      data: { id: owner, email: owner + "@example.invalid", name: "Test" },
    });
    const choice = (slug: string, schoolRank: 1 | 3 | 5 = 1) => ({
      id: "l5r-4e-core-tattoo-" + slug,
      schoolRank,
    });
    const draft = {
      ...emptyDraft,
      affiliationId: "l5r-4e-core-dragon",
      familyProfileId: "l5r-4e-core-togashi-order-dragon",
      schoolId: togashiId,
      trainingKey: togashiId,
      name: "Togashi",
      schoolSkills: {
        4: ["l5r-4e-core-skill-lore-gozoku"],
        6: ["l5r-4e-core-skill-weapon-crossbow"],
      },
      tattoos: [choice("crane")],
      allowFreeAdditions: true,
    };
    const hida = "l5r-4e-core-hida-bushi-school";
    const spell = await prisma.spell.findFirstOrThrow({
      where: { masteryLevel: { gte: 4 } },
      select: { id: true, slug: true, name: true },
    });
    const [kata, kiho, technique] = await Promise.all([
      prisma.kata.findFirstOrThrow({ select: { id: true, slug: true, name: true } }),
      prisma.kiho.findFirstOrThrow({ select: { id: true, slug: true, name: true } }),
      prisma.technique.findFirstOrThrow({
        where: { schoolId: { not: hida } },
        select: { id: true, slug: true, name: true },
      }),
    ]);
    for (const allowFreeAdditions of [false, true]) {
      const otherId = randomUUID();
      const other = await saveCharacter(owner, {
        id: otherId,
        revision: null,
        startingXp: 40,
        draft: {
          ...emptyDraft,
          name: "Hida",
          schoolId: hida,
          trainingKey: hida,
          familyProfileId: "l5r-4e-core-hida-crab",
          affiliationId: "l5r-4e-core-crab",
          schoolSkills: { 6: ["l5r-4e-core-skill-jiujutsu"] },
          equipment: { 0: "Armure légère", 3: "Arme lourde" },
          allowFreeAdditions,
        },
      });
      assert.ok(other.ok, JSON.stringify(other));
      const sheet = await readCharacter(owner, otherId);
      assert.ok(sheet);
      const result = await saveSheet(owner, otherId, {
        revision: sheet.updatedAt.toISOString(),
        draft: {
          ...emptySheetDraft,
          freeAdditions: [
            { kind: "tattoo", id: choice("wolf").id, slug: "wolf", name: "Loup", cost: 0 },
            { kind: "spell", ...spell, cost: 3 },
            { kind: "kata", ...kata, cost: 2 },
            { kind: "kiho", ...kiho, cost: 1 },
            { kind: "technique", ...technique, cost: 4 },
          ],
        },
      });
      assert.equal(!result.error, allowFreeAdditions);
      const after = await readCharacter(owner, otherId);
      assert.equal(after?.tattooTraining.steps.length, 0);
      assert.equal(after?.tattooTraining.known.length, Number(allowFreeAdditions));
      assert.equal(
        after?.spells.some(({ id }) => id === spell.id),
        allowFreeAdditions,
      );
      assert.equal(after?.kataIds.includes(kata.id), allowFreeAdditions);
      assert.equal(
        after?.kihos.some(({ id }) => id === kiho.id),
        allowFreeAdditions,
      );
      assert.equal(after?.startingTechniqueIds.includes(technique.id), allowFreeAdditions);
      assert.equal(after?.remainingXp, allowFreeAdditions ? 30 : 40);
    }
    const created = await saveCharacter(owner, { draft, id, startingXp: 2000, revision: null });
    assert.ok(created.ok, JSON.stringify(created));
    const read = async () => {
      const c = await readCharacter(owner, id);
      assert.ok(c);
      return c;
    };
    let c = await read();
    const save = (changes: Partial<SheetDraft>, user: string = owner) =>
      saveSheet(user, id, {
        draft: { ...emptySheetDraft, ...changes },
        revision: c.updatedAt.toISOString(),
      });
    async function apply(changes: Partial<SheetDraft>) {
      const result = await save(changes);
      assert.equal(result.error, undefined);
      c = await read();
    }
    assert.deepEqual(c.summary?.techniques, ["Le Sang des kami"]);
    assert.equal(c.remainingXp, 2000);
    assert.equal(c.tattooTraining.known.length, 1);
    const free = {
      kind: "tattoo" as const,
      id: choice("wolf").id,
      slug: "wolf",
      name: "Loup",
      cost: 3,
    };
    assert.ok((await save({ tattoos: [choice("crane")] })).error);
    assert.ok((await save({ tattoos: [choice("wolf", 3)] })).error);
    assert.ok((await save({ freeAdditions: [free], tattoos: [choice("wolf")] })).error);
    assert.ok((await save({ freeAdditions: [free] }, "other")).error);
    assert.ok((await save({ freeAdditions: [{ ...free, cost: 3000 }] })).error);
    assert.equal(
      sheetDraftSchema.safeParse({ ...emptySheetDraft, freeAdditions: [{ ...free, cost: -1 }] })
        .success,
      false,
    );
    // A late catalog mismatch must roll back a grant inserted earlier in the transaction.
    assert.ok(
      (await save({ tattoos: [choice("lion")], freeAdditions: [{ ...free, slug: "invalid" }] }))
        .error,
    );
    assert.equal((await read()).tattooTraining.known.length, 1);
    const concurrent = await Promise.all([
      save({ freeAdditions: [free] }),
      save({ freeAdditions: [free] }),
    ]);
    assert.equal(concurrent.filter((x) => !x.error).length, 1);
    c = await read();
    assert.equal(c.remainingXp, 1997);
    assert.ok((await save({ tattoos: [choice("wolf")] })).error);
    const scores = (n: number) =>
      Object.fromEntries(Object.keys(c.summary!.attributes).map((a) => [a, n]));
    await apply({ attributes: scores(3), tattoos: [choice("mantis")] });
    assert.equal(c.summary?.insightRank, 2);
    const learn = (rank: number) => ({
      add: [
        {
          id: c.techniqueTraining.catalog.find((t) => t.schoolRank === rank)!.id,
          insightRank: rank,
        },
      ],
      remove: [],
    });
    const rank3 = { ...scores(3), VOID: 5 };
    await apply({ attributes: rank3, techniques: learn(2), tattoos: [choice("phoenix", 3)] });
    assert.equal(c.summary?.insightRank, 3);
    assert.deepEqual(
      c.techniqueTraining.learned.map((t) => t.schoolRank),
      [2, 3],
    );
    await apply({ attributes: scores(3) });
    assert.equal(c.tattooTraining.known.length, 4);
    await apply({ attributes: rank3, tattoos: [choice("ocean", 3)] });
    await apply({
      attributes: scores(3),
      removeTattoos: [choice("phoenix").id, choice("ocean").id],
      techniques: { add: [], remove: [3] },
    });
    assert.equal(c.tattooTraining.known.length, 3);
    await apply({ attributes: rank3, tattoos: [choice("phoenix", 3)] });
    await apply({ attributes: scores(4), techniques: learn(4) });
    await apply({
      attributes: { ...scores(4), VOID: 6 },
      tattoos: [choice("ocean", 3), choice("lion", 5), choice("dragon", 5)],
    });
    assert.equal(c.summary?.insightRank, 5);
    assert.equal(c.tattooTraining.known.filter((k) => k.origin === "SCHOOL").length, 6);
    assert.deepEqual(
      c.techniqueTraining.learned.map((t) => t.schoolRank),
      [2, 3, 4, 5],
    );

    // Optional kiho and the six school tattoos have independent entitlements.
    await prisma.character.update({ where: { id }, data: { allowOptionalKihos: true } });
    c = await read();
    await apply({ kihos: [{ id: "l5r-4e-core-kiho-air-fist" }] });
    assert.equal(c.kihos.length, 1);
    assert.equal(c.tattooTraining.known.length, 7);
    const before = c.voidPoints;
    await apply({ tattooAction: { id: choice("crane").id, action: "activate" } });
    for (const slug of ["phoenix", "ocean"])
      await apply({ tattooAction: { id: choice(slug).id, action: "use" } });
    await apply({ tattooAction: { id: choice("ocean").id, action: "reset" } });
    assert.deepEqual(
      c.tattooTraining.known.filter((k) => k.used).map((k) => k.tattooId),
      [choice("phoenix").id],
    );
    assert.equal(c.voidPoints, before);
  },
);
