import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adjustWounds,
  defaultWoundMultiplier,
  getHealth,
  healthChangeSchema,
  nightRecovery,
  woundMultiplierSchema,
} from "./wounds";
import { draftSchema, emptyDraft, campaignSettingsSchema } from "./creation/character-schema";

for (const [multiplier, total] of [
  [2, 19],
  [3, 26],
  [4, 33],
  [5, 40],
] as const) {
  test(`Terre × ${multiplier} — seuils inclusifs et mort au-delà du dernier rang`, () => {
    const health = getHealth(3, multiplier, 0);
    assert.equal(health.maxWounds, total * 3);
    assert.equal(health.levels.length, 8);
    health.levels.forEach(({ name, capacity, threshold }, index) => {
      assert.equal(capacity, index ? 3 * multiplier : 15);
      assert.equal(threshold, 15 + 3 * index * multiplier);
      assert.equal(getHealth(3, multiplier, threshold).current?.name, name);
      assert.equal(
        getHealth(3, multiplier, threshold + 1).current?.name,
        health.levels[index + 1]?.name,
      );
    });
    assert.equal(getHealth(3, multiplier, total * 3 + 1).remaining, 0);
    assert.equal(getHealth(3, multiplier, 0, ["bad-health"]).maxWounds, total * 2);
    assert.equal(getHealth(3, multiplier, 0, ["permanent-wound"]).maxWounds, 21 * multiplier);
    assert.ok(
      campaignSettingsSchema.safeParse({
        name: "Test",
        id: "",
        disadvantageCreditLimit: 10,
        woundMultiplier: multiplier,
      }).success,
    );
    assert.ok(draftSchema.safeParse({ ...emptyDraft, woundMultiplier: multiplier }).success);
  });
}

test("Standard, anciens brouillons et validation des saisies", () => {
  assert.equal(defaultWoundMultiplier, 2);
  assert.ok(draftSchema.safeParse(emptyDraft).success);
  for (const value of [1, 6, 2.5, "3"])
    assert.equal(woundMultiplierSchema.safeParse(value).success, false);
  for (const value of [
    { lost: -1, healed: 0 },
    { lost: 0, healed: 0.5 },
    { lost: 1, healed: 0, woundMultiplier: 3 },
  ])
    assert.equal(healthChangeSchema.safeParse(value).success, false);
  assert.ok(healthChangeSchema.safeParse({ woundMultiplier: null }).success);
});

test("Les PV perdus sont indépendants des changements de Terre et de campagne", () => {
  const wounds = adjustWounds(35, 8, 2, 52);
  assert.equal(wounds, 41);
  assert.equal(getHealth(2, 2, wounds).current, undefined);
  assert.equal(getHealth(2, 3, wounds).remaining, 11);
  assert.equal(getHealth(3, 2, wounds).remaining, 16);
  assert.equal(adjustWounds(wounds, 0, 50, 52), 0);
});

test("Blessure permanente et Mauvaise santé ne se soignent pas", () => {
  const traits = ["bad-health", "permanent-wound"];
  const health = getHealth(3, 2, 0, traits);
  assert.equal(health.current?.name, "Égratigné");
  assert.equal(health.remaining, 28);
  assert.equal(getHealth(3, 2, 5, traits).current?.name, "Légèrement blessé");
  assert.equal(getHealth(3, 2, 29, traits).current, undefined);
});

test("La douleur modifie uniquement les malus et Guérison rapide uniquement le repos", () => {
  const penalties = (...traits: string[]) => {
    const health = getHealth(2, 2, 11, traits);
    assert.equal(health.remaining, 27);
    return health.levels.map((l) => l.penalty);
  };
  assert.deepEqual(penalties("strength-of-the-earth"), [0, 0, 2, 7, 12, 17, 37, null]);
  assert.deepEqual(penalties("low-pain-threshold"), [0, 8, 10, 15, 20, 25, 45, null]);
  assert.deepEqual(penalties("quick-healer"), [0, 3, 5, 10, 15, 20, 40, null]);
  assert.equal(nightRecovery(3, 2, []), 8);
  assert.equal(nightRecovery(3, 2, ["quick-healer"]), 12);
});

test("Les pertes vident les niveaux depuis Indemne et les soins les remplissent en sens inverse", () => {
  const values = (lost: number) => getHealth(2, 2, lost).levels.map((level) => level.remaining);
  assert.deepEqual(values(0), [10, 4, 4, 4, 4, 4, 4, 4]);
  assert.deepEqual(values(12), [0, 2, 4, 4, 4, 4, 4, 4]);
  assert.deepEqual(values(adjustWounds(12, 0, 5, 38)), [3, 4, 4, 4, 4, 4, 4, 4]);
  assert.deepEqual(values(39), [0, 0, 0, 0, 0, 0, 0, 0]);
});

test("l’ajout libre est désactivé par défaut et configurable indépendamment des PV", () => {
  assert.equal(emptyDraft.allowFreeAdditions, false);
  assert.ok(draftSchema.safeParse({ ...emptyDraft, allowFreeAdditions: undefined }).success);
  for (const allowFreeAdditions of [true, false]) {
    const settings = { woundMultiplier: null, allowFreeAdditions };
    assert.deepEqual(healthChangeSchema.parse(settings), settings);
    assert.equal(
      draftSchema.parse({ ...emptyDraft, ...settings }).allowFreeAdditions,
      allowFreeAdditions,
    );
  }
  assert.equal(
    healthChangeSchema.safeParse({ lost: 1, healed: 0, allowFreeAdditions: true }).success,
    false,
  );
  assert.equal(
    healthChangeSchema.safeParse({ woundMultiplier: null, allowFreeAdditions: "false" }).success,
    false,
  );
  assert.equal(draftSchema.safeParse({ ...emptyDraft, allowFreeAdditions: "true" }).success, false);
});

test("Les pertes sont plafonnées et le repos soigne dès la première nuit", () => {
  const { maxWounds } = getHealth(2, 2, 0);
  const recovery = nightRecovery(2, 1, ["quick-healer"]);
  assert.equal(adjustWounds(35, 10, 0, maxWounds), maxWounds);
  assert.equal(adjustWounds(50, 0, recovery, maxWounds), maxWounds - 9);
  assert.equal(adjustWounds(3, 0, recovery, maxWounds), 0);
});
