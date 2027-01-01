import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { coreCatalog } from "../../prisma/data/l5r-4e-core/catalog";
import { frenchCoreCatalog } from "../../prisma/data/l5r-4e-core/fr/catalog";
import {
  planTattoos,
  startingTattoos,
  tattooCatalogSchema,
  tattooDuration,
  togashiId,
  trackTattoo,
  type TattooTraining,
} from "./tattoos";
import { planTechniques } from "./progression/techniques";
import { phoenixThreshold } from "./wounds";

const catalog = frenchCoreCatalog.tattoos;
const training = startingTattoos(togashiId, catalog);
const option = (slug: string) => catalog.find((t) => t.slug === slug)!;
const grant = (slug: string, schoolRank: number | null) => ({
  tattooId: option(slug).id,
  schoolRank,
  origin: schoolRank ? ("SCHOOL" as const) : ("FREE" as const),
  active: false,
  used: false,
});

test("20 fiches bilingues, références imprimées et transcriptions", () => {
  const rules = (rows: typeof catalog) =>
    rows.map(({ id, slug, rules, sourcePage, sourcebookId }) => ({
      id,
      slug,
      rules,
      sourcePage,
      sourcebookId,
    }));
  assert.deepEqual(rules(catalog), rules(coreCatalog.tattoos));
  for (const [file, rows] of [
    ["fr/", catalog],
    ["", coreCatalog.tattoos],
  ] as const) {
    const md = readFileSync("prisma/data/l5r-4e-core/" + file + "tattoos.md", "utf8");
    for (const row of rows)
      assert.ok(md.includes(`## ${row.name} (p. ${row.sourcePage})\n\n${row.description}\n`));
    assert.deepEqual(
      [115, 116].map((p) => rows.filter((t) => t.sourcePage === p).length),
      [13, 7],
    );
  }
  for (const invalid of [
    catalog[1],
    { ...catalog[0], sourcebookId: undefined },
    { ...catalog[0], rules: option("wolf").rules },
  ])
    assert.equal(tattooCatalogSchema.safeParse([invalid, ...catalog.slice(1)]).success, false);
});

test("droits selon le parcours Togashi uniquement", () => {
  const count = (t: TattooTraining, n: number) =>
    planTattoos(t, n).groups.reduce((sum, g) => sum + g.remaining, 0);
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => count(training, n)),
    [2, 2, 4, 4, 6],
  );
  for (const id of ["other-monk", "mirumoto-bushi-school"])
    assert.equal(count(startingTattoos(id, catalog), 5), 0);
  assert.equal(count({ ...training, steps: [{ schoolRank: 1, insightRank: 2, until: 5 }] }, 6), 4);
  assert.ok(
    planTattoos({ ...training, steps: [{ schoolRank: null, insightRank: 1 }] }, 5).incomplete,
  );
});
test("au retour du rang 3, seuls les dons conservés consomment les choix", () => {
  for (const n of [0, 1, 2]) {
    const known = [grant("lion", null), ...[grant("crab", 3), grant("wolf", 3)].slice(0, n)];
    const t = { ...training, known };
    assert.equal(planTattoos(t, 2).groups.length, 1);
    assert.equal(planTattoos(t, 3).groups[1].remaining, 2 - n);
    assert.ok(planTattoos(t, 2, [], [], [option("lion").id]).error);
    if (n) assert.ok(planTattoos(t, 2, [{ id: option("crab").id, schoolRank: 1 }]).error);
  }
  const choice = { id: option("wolf").id, schoolRank: 3 as const };
  assert.ok(planTattoos(training, 2, [choice]).error);
  assert.ok(planTattoos(training, 3, [choice, choice]).error);
  assert.ok(planTattoos(training, 3, [choice], [choice.id]).error);
});
test("le don ancien du rang 3 ne bloque ni ne double les techniques", () => {
  const catalog = [2, 3, 4, 5].map((rank) => ({
    id: String(rank),
    name: String(rank),
    schoolRank: rank,
    insightRank: rank,
    schoolId: togashiId,
    schoolName: "Togashi",
    description: "",
    source: { sourcebook: "Core", page: 115 },
  }));
  const scores = { insightRank: 4, earth: 3, perception: 3, honor: null, skills: [] };
  for (const learned of [[catalog[0]], catalog.slice(0, 2)]) {
    const plan = planTechniques({ catalog, learned }, undefined, scores);
    assert.deepEqual(
      plan.learned?.map((t) => t.schoolRank),
      [2, 3],
    );
    assert.equal(plan.options?.[0].schoolRank, 4);
  }
});
test("durées et seuil du Phénix", () => {
  assert.deepEqual(
    ["crab", "crane", "wolf"].map((s) => tattooDuration(option(s), 3)),
    ["6 rounds", "1 heure", "3 heures"],
  );
  assert.match(tattooDuration(option("wolf"), 0), /rang/);
  assert.equal(phoenixThreshold(2, 2, 30, [], 1), false);
  assert.equal(phoenixThreshold(2, 2, 31, [], 1), true);
  assert.equal(phoenixThreshold(2, 2, 35, [], 0), false);
});
test("la Mante reste passive, le Phénix préserve la Grue et chaque délai est indépendant", () => {
  const known = ["ocean", "phoenix", "crane", "mantis"].map((s) => grant(s, null));
  function act(slug: string, action: "activate" | "use" | "reset") {
    const updates = trackTattoo(planTattoos({ ...training, known }, 3), {
      id: option(slug).id,
      action,
    });
    assert.ok(updates);
    for (const u of updates)
      Object.assign(
        known.find((k) => k.tattooId === u.tattooId)!,
        u,
      );
  }
  act("crane", "activate");
  act("phoenix", "use");
  assert.equal(known[2].active, true);
  act("ocean", "use");
  assert.equal(known[2].active, false);
  act("ocean", "reset");
  assert.deepEqual(
    known.map((k) => k.used),
    [false, true, false, false],
  );
  const plan = planTattoos({ ...training, known }, 3);
  assert.equal(trackTattoo(plan, { id: option("phoenix").id, action: "use" }), null);
  assert.equal(trackTattoo(plan, { id: option("mantis").id, action: "activate" }), null);
});
