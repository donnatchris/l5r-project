import assert from "node:assert/strict";
import { test } from "node:test";
import { coreCatalog, parseCoreCatalog } from "../../prisma/data/l5r-4e-core/catalog";
import { frenchCoreCatalog } from "../../prisma/data/l5r-4e-core/fr/catalog";
import { getRings, startingAttributes } from "./creation/character-rules";
import { traitEffectsOf } from "./creation/trait-effects";
import { traitEffectsSchema } from "./creation/catalog-schemas";
import {
  kihoChoiceSchema,
  kihoRulesSchema,
  planKihos,
  startingKihoTraining,
  type KihoTraining,
} from "./kihos";

const catalog = frenchCoreCatalog.kihos.map((k) => ({
  ...k,
  source: { sourcebook: k.sourcebookId, page: k.sourcePageStart },
}));
const rings = { AIR: 2, EARTH: 2, FIRE: 2, WATER: 2, VOID: 3 };
function monk(slug = "the-four-temples-monk") {
  const school = frenchCoreCatalog.schools.find((s) => s.slug === slug)!;
  return startingKihoTraining(
    { ...school, kihoRules: kihoRulesSchema.parse(school.additionalOptions).kiho },
    catalog,
  );
}
function choice(slug: string, insightRank?: number) {
  return { id: catalog.find((k) => k.slug === slug)!.id, insightRank };
}
const air = choice("air-fist", 1),
  earth = choice("earthen-fist", 1),
  silence = choice("the-great-silence", 1);
const purchase = choice("air-fist");

test("Les 44 kiho ont les mêmes références et caractéristiques dans les deux langues", () => {
  const mechanics = (k: (typeof coreCatalog.kihos)[number]) => ({
    ...k,
    name: undefined,
    description: undefined,
  });
  assert.deepEqual(coreCatalog.kihos.map(mechanics), frenchCoreCatalog.kihos.map(mechanics));
  assert.deepEqual(
    ["AIR", "EARTH", "FIRE", "WATER", "VOID"].map(
      (r) => catalog.filter((k) => k.ring === r).length,
    ),
    [9, 9, 9, 8, 9],
  );
  const k = catalog.find((k) => k.id === silence.id)!;
  assert.deepEqual(
    [k.ring, k.masteryLevel, k.type, k.atemi, k.source.page],
    ["AIR", 4, "MYSTICAL", true, 262],
  );
});
test("Rejet des entrées invalides et des doublons", () => {
  assert.doesNotThrow(() => parseCoreCatalog(coreCatalog));
  const [first, ...rest] = coreCatalog.kihos;
  for (const invalid of [
    { ...first, masteryLevel: 0 },
    { ...first, sourcebookId: "absent" },
    rest[0],
  ]) {
    assert.throws(() => parseCoreCatalog({ ...coreCatalog, kihos: [invalid, ...rest] }));
  }
  assert(!kihoChoiceSchema.safeParse({ ...purchase, cost: 0 }).success);
});
test("Vide de départ et quotas des écoles, sans dépenser les choix lors d’un achat", () => {
  const t = monk();
  assert.equal(
    getRings(
      startingAttributes(null, { bonus: "AWARENESS", kihoRules: t.steps[0].school.kihoRules }),
    ).VOID,
    3,
  );
  assert.equal(getRings(startingAttributes(null)).VOID, 2);
  const p = planKihos(t, rings, 3, [purchase]);
  assert.equal(p.cost, 3);
  assert.deepEqual(
    p.groups.map((g) => g.remaining),
    [3, 2, 2, 2],
  );
  assert.equal(
    planKihos(monk("the-temples-of-the-thousand-fortunes-monk"), rings, 1).groups[0].remaining,
    4,
  );
  assert(planKihos(t, rings, 1, [purchase, choice("earthen-fist")]).error);
  assert(planKihos(t, rings, 3, [air, purchase]).error);
  assert(planKihos(t, rings, 3, [air], [], [air.id]).error);
});
test("Le rattrapage garde le rang d’origine et utilise les Anneaux actuels", () => {
  const t = monk();
  assert(planKihos(t, rings, 3, [silence]).error);
  assert.equal(planKihos(t, { ...rings, AIR: 3 }, 3, [silence]).error, undefined);
  assert(planKihos(t, rings, 1, [choice("the-great-silence", 2)]).error);
  t.known.push({ kihoId: air.id, ring: "AIR", origin: "CREATION", insightRank: 1 });
  assert.deepEqual(
    planKihos(t, rings, 3, [earth]).groups.map((g) => g.remaining),
    [1, 2, 2, 3],
  );
  t.steps[0].until = 3;
  assert.deepEqual(
    planKihos(t, rings, 3).groups.map((g) => g.insightRank),
    [1, 2],
  );
});
test("Les Sept Tonnerres fixent leur élément et ne bonifient que celui-ci", () => {
  const t = monk("the-shrine-of-the-seven-thunders-monk");
  assert.equal(
    planKihos(t, rings, 1, [silence, air, choice("soul-of-the-four-winds", 1)]).error,
    undefined,
  );
  assert(planKihos(t, rings, 1, [air, earth]).error);
  t.known.push({ kihoId: air.id, ring: "AIR", origin: "CREATION", insightRank: 1 });
  assert(planKihos(t, rings, 1, [earth]).error);
  assert(planKihos(t, rings, 2, [choice("root-the-mountain", 2)]).error);
  assert.equal(planKihos(t, rings, 2, [choice("way-of-the-willow", 2)]).error, undefined);
});
test("L’option étend uniquement les achats autorisés, avec seuil et tarif par profil", () => {
  for (const type of ["MONK", "SHUGENJA", "NINJA", "BUSHI"] as const) {
    const t: KihoTraining = startingKihoTraining({ id: type, slug: type, types: [type] }, catalog);
    assert(planKihos(t, rings, 3, [purchase]).error);
    t.optional = true;
    if (type === "BUSHI") {
      assert(planKihos(t, rings, 3, [purchase]).error);
      continue;
    }
    const high = { ...rings, AIR: 3 };
    assert.equal(planKihos(t, high, 3, [purchase]).cost, type === "MONK" ? 5 : 6);
    if (type === "NINJA") assert(planKihos(t, high, 2, [purchase]).error);
    if (type === "SHUGENJA") assert(planKihos(t, rings, 4, [purchase]).error);
    if (type === "MONK") assert.equal(planKihos(t, rings, 1, [purchase]).cost, 5);
    assert.equal(
      Boolean(planKihos(t, high, 3, [choice("flee-the-darkness")]).error),
      type !== "MONK",
    );
  }
});
test("Ami de la Confrérie réduit le prix sans modifier le plafond ou la maîtrise", () => {
  const trait = frenchCoreCatalog.characterTraits.find(
    (t) => t.slug === "friend-of-the-brotherhood",
  )!;
  const { kihoRate } = traitEffectsOf([
    { trait: { slug: trait.slug, effects: traitEffectsSchema.parse(trait.effects) }, choices: {} },
  ]);
  const t = startingKihoTraining(
    { id: "s", slug: "s", types: ["SHUGENJA"] },
    catalog,
    true,
    kihoRate,
  );
  assert.equal(planKihos(t, rings, 1, [choice("song-of-the-world")]).cost, 3);
  assert(planKihos(t, rings, 1, [purchase]).error);
  t.known.push({ kihoId: air.id, ring: "AIR", origin: "PURCHASE", insightRank: null });
  assert(planKihos(t, rings, 1, [choice("song-of-the-world")]).error);
});
