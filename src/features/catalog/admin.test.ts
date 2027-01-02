import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { CatalogError, parseEntry, targetSchema, type Slug } from "./admin-schema";
import { requireAdmin, saveEntry, removeEntry } from "./admin-service";
import type { Field } from "./admin-fields";

function formOf(fields: Field[]) {
  const form = new FormData();
  for (const { key, value, type } of fields) {
    if (type === "checkbox") {
      if (value === "true") form.set(key, "on");
    } else if (Array.isArray(value)) value.forEach((item) => form.append(key, item));
    else form.set(key, value);
  }
  return form;
}

test("les commandes du catalogue sont limitées aux rubriques et champs prévus", () => {
  assert.equal(targetSchema.safeParse({ category: "user", id: "a" }).success, false);
  assert.equal(
    targetSchema.safeParse({ category: "clans", id: "a", role: "ADMIN" }).success,
    false,
  );
  const form = new FormData();
  form.set("name", "Test");
  form.set("kind", "MAJOR_CLAN");
  form.set("role", "ADMIN");
  assert.equal("role" in parseEntry("clans", form), false);
  form.set("kind", "ADMIN");
  assert.throws(() => parseEntry("clans", form), CatalogError);
});

test("les pages et les éléments doivent être valides", () => {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    name: "Test",
    description: "Texte",
    sourcebookId: "a",
    sourcePageStart: "5",
    sourcePageEnd: "4",
    ring: "FIRE",
    type: "MARTIAL",
    masteryLevel: "2",
  }))
    form.set(key, value);
  assert.throws(() => parseEntry("kihos", form), /dernière page/);
  form.set("sourcePageEnd", "");
  assert.equal(parseEntry("kihos", form).sourcePageEnd, null);
  form.set("ring", "METAL");
  assert.throws(() => parseEntry("kihos", form), CatalogError);
});

test(
  "droits et cycle complet des onze rubriques sur une base de test locale initialisée",
  { skip: process.env.TEST_CATALOG !== "1" },
  async (t) => {
    assert.match(process.env.DATABASE_URL ?? "", /^postgresql:\/\/[^/]*@127\.0\.0\.1:\d+\/\w+$/);
    const { prisma } = await import("@/lib/prisma");
    const { editorFields } = await import("./admin-fields");

    t.after(() => prisma.$disconnect());
    const rollback = new Error("Fin du test");
    await assert.rejects(
      prisma.$transaction(
        async (tx) => {
          const id = randomUUID();
          const user = await tx.user.create({
            data: { id, email: id + "@example.invalid", name: "Test" },
          });
          assert.equal(user.role, "USER");
          await assert.rejects(requireAdmin(tx, undefined), CatalogError);
          await assert.rejects(requireAdmin(tx, id), CatalogError);
          await tx.user.update({ where: { id }, data: { role: "ADMIN" } });
          await requireAdmin(tx, id);
          const samples: [Slug, string][] = [
            ["clans", (await tx.affiliation.findFirstOrThrow()).id],
            ["familles", (await tx.familyProfile.findFirstOrThrow()).id],
            ["ecoles", (await tx.school.findFirstOrThrow()).id],
            ["competences", (await tx.skill.findFirstOrThrow()).id],
            [
              "avantages",
              (await tx.characterTrait.findFirstOrThrow({ where: { kind: "ADVANTAGE" } })).id,
            ],
            [
              "desavantages",
              (await tx.characterTrait.findFirstOrThrow({ where: { kind: "DISADVANTAGE" } })).id,
            ],
            ["techniques", (await tx.technique.findFirstOrThrow()).id],
            ["sorts", (await tx.spell.findFirstOrThrow()).id],
            ["kihos", (await tx.kiho.findFirstOrThrow()).id],
            ["katas", (await tx.kata.findFirstOrThrow()).id],
            ["tatouages", (await tx.tattoo.findFirstOrThrow()).id],
          ];
          // A rankless technique is granted to every character in its school.
          // Keep the temporary school until its technique has been removed.
          let testSchool: string | undefined;
          for (const [category, sample] of samples) {
            const template = formOf(await editorFields(tx, { category, id: sample }));
            if (category === "techniques") {
              assert.ok(testSchool);
              template.set("schoolId", testSchool);
              template.set("rank", "");
            }
            template.set("name", "Test " + category);
            const added = await saveEntry(tx, { category, id: null }, template);
            const target = { category, id: added.id };
            const fields = await editorFields(tx, target);
            const edit = formOf(fields);
            assert.equal(edit.get("name"), "Test " + category);
            edit.set("name", "Modification");
            const updated = await saveEntry(tx, target, edit);
            assert.equal(updated.id, added.id);
            assert.equal(updated.slug, added.slug);
            assert.equal(formOf(await editorFields(tx, target)).get("name"), "Modification");
            if (category === "ecoles") {
              testSchool = added.id;
              continue;
            }
            await removeEntry(tx, target);
            await assert.rejects(editorFields(tx, target));
          }
          assert.ok(testSchool);
          const temporary = { category: "ecoles", id: testSchool } as const;
          await removeEntry(tx, temporary);
          await assert.rejects(editorFields(tx, temporary));
          const school = await tx.technique.findFirstOrThrow();
          await assert.rejects(
            removeEntry(tx, { category: "ecoles", id: school.schoolId }),
            CatalogError,
          );
          throw rollback;
        },
        { timeout: 60000 },
      ),
      (error) => error === rollback,
    );
  },
);
