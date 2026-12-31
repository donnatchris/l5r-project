import assert from "node:assert/strict";
import { test } from "node:test";
import { getInitiative, initiativeVoidBonus, type InitiativeInput } from "./initiative";
import { rollDice } from "./dice";

const base: InitiativeInput = {
  reflexes: 3,
  insightRank: 2,
  voidRing: 4,
  skills: [],
  traits: [],
  techniqueIds: [],
  kataIds: [],
};

test("l’initiative garde les Réflexes effectifs et n’ajoute pas Rapide au jet initial", () => {
  const result = getInitiative({ ...base, traits: [{ trait: { slug: "quick" }, choices: {} }] });
  assert.deepEqual(result.pool, { rolled: 5, kept: 3 });
  assert.equal(result.modifier, 0);
  assert.equal(result.reminders.length, 1);
  assert.deepEqual(getInitiative({ ...base, reflexes: 2 }).pool, { rolled: 4, kept: 2 });
});

test("Prévoyance et la Voie du Scorpion modifient les dés", () => {
  const gift = (gift: string) =>
    getInitiative({
      ...base,
      traits: [{ trait: { slug: "inner-gift" }, choices: { gift } }],
      techniqueIds: ["l5r-4e-core-bayushi-bushi-school-the-way-of-the-scorpion"],
    });
  assert.deepEqual(gift("foresight").pool, { rolled: 7, kept: 4 });
  assert.deepEqual(gift("empathy").pool, { rolled: 6, kept: 4 });
});

test("les bonus fixes et le Vide s’ajoutent une seule fois après la sélection des dés", () => {
  const { pool, modifier } = getInitiative({
    ...base,
    skills: [
      { slug: "battle", rank: 6 },
      { slug: "iaijutsu", rank: 3 },
    ],
    techniqueIds: [
      "l5r-4e-core-kakita-bushi-school-the-way-of-the-crane",
      "l5r-4e-core-tsuruchi-archer-school-always-be-ready",
    ],
  });
  assert.equal(modifier, 15);
  const result = rollDice(
    pool,
    { explodeTens: true, rerollOnes: false, modifier: modifier + initiativeVoidBonus },
    () => 2,
  );
  assert.equal(result.total, 31);
  assert.equal(result.kept.length, 3);
});

test("les effets facultatifs exigent la capacité et la sélection", () => {
  const flags = ["balance", "mounted", "polearms", "utaku", "ichiro"];
  const input = {
    ...base,
    skills: [
      { slug: "polearms", rank: 3 },
      { slug: "battle", rank: 4 },
    ],
    kataIds: ["l5r-4e-core-kata-balance-the-elements-style"],
    techniqueIds: [
      "l5r-4e-core-morito-bushi-school-legacy-of-the-four-winds",
      "l5r-4e-core-utaku-battle-maiden-the-void-of-war",
      "l5r-4e-core-ichiro-bushi-school-return-the-strike",
    ],
  };
  assert.deepEqual(getInitiative(base, flags), getInitiative(base));
  assert.equal(getInitiative(input).modifier, 0);
  assert.deepEqual(getInitiative(input).pool, getInitiative(base).pool);
  assert.deepEqual(getInitiative(input, flags).pool, { rolled: 7, kept: 4 });
  assert.equal(getInitiative(input, flags).modifier, -10);
});

test("les dés au-delà de dix sont convertis selon la page 77", () => {
  for (const [reflexes, insightRank, kept, modifier] of [
    [4, 8, 5, 0],
    [9, 4, 10, 2],
    [10, 4, 10, 8],
  ]) {
    const result = getInitiative({ ...base, reflexes, insightRank });
    assert.deepEqual(result.pool, { rolled: 10, kept });
    assert.equal(result.modifier, modifier);
  }
});
