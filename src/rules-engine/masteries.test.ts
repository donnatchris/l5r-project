import test from "node:test";
import assert from "node:assert/strict";
import {
  armorAdjustment,
  masteryBenefits,
  skillContexts,
  focusContexts,
  attackContexts,
  poolLabel,
  movement,
  healingPool,
  netWounds,
  readyWeapon,
  recoveryHint,
} from "./masteries";
import { getSpellCastingPool } from "./spell-rules";

test("Rang 10, p. 79 et 133, l’Augmentation ne modifie pas le total et se dépense une fois", () => {
  assert.deepEqual(masteryBenefits(9, undefined, true), { freeRaises: 0, tnReduction: 0 });
  assert.deepEqual(masteryBenefits(10), { freeRaises: 1, tnReduction: 0 });
  assert.deepEqual(masteryBenefits(10, undefined, true), { freeRaises: 0, tnReduction: 5 });
  const maneuver = attackContexts("staves", 10)[0];
  assert.deepEqual(masteryBenefits(10, maneuver), { freeRaises: 2, tnReduction: 0 });
  assert.deepEqual(masteryBenefits(10, maneuver, true), { freeRaises: 1, tnReduction: 5 });
  assert.equal(masteryBenefits(10, skillContexts("acting", 10)[0], true).tnReduction, 20);
  assert.equal(poolLabel({ rolled: 14, kept: 4 }), "10g6");
});

test("Manœuvres limitées à l’arme et au rang de compétence", () => {
  assert.equal(attackContexts("knives", 5, "tanto").length, 0);
  assert.equal(attackContexts("knives", 5, "jitte").length, 1);
  assert.equal(attackContexts("knives", 7, "sai").length, 2);
  assert.equal(attackContexts("chain-weapons", 6).length, 0);
  assert.equal(attackContexts("chain-weapons", 7).length, 2);
  assert.equal(armorAdjustment(2, 5), 5);
  assert.equal(armorAdjustment(2, 5, { label: "Lutte", ignoreArmor: true }), -5);
  assert.equal(armorAdjustment(undefined, 5), 0);
  assert.equal(netWounds(2, 5), 0);
  assert.ok(readyWeapon("kenjutsu", 1, "katana", "MEDIUM", 3));
  assert.equal(readyWeapon("kenjutsu", 1, "wakizashi", "MEDIUM", 3), undefined);
});

test("Opposition, magie, soins, duel et circonstances", () => {
  assert.equal(getSpellCastingPool(3, 2, 0, 4)?.rolled, 5);
  assert.deepEqual(getSpellCastingPool(3, 2, 0, 5), { rolled: 6, kept: 3 });
  assert.equal(healingPool(5).rolled, 2);
  assert.match(recoveryHint("meditation", 7)!, /3/);
  assert.equal(skillContexts("courtier", 4).length, 0);
  assert.equal(skillContexts("etiquette", 5)[0].rolled, 1);
  assert.equal(skillContexts("investigation", 5)[0].modifier, 5);
  assert.equal(skillContexts("stealth", 1, 5)[0].rolled, 1);
  assert.equal(skillContexts("forgery", 7)[0].kept, 1);
  assert.equal(focusContexts(6)[0].kept, 1);
  assert.equal(focusContexts(7)[0].kept, 2);
});

test("Athlétisme et Discrétion · p. 85, 139 et 145", () => {
  assert.equal(movement(3, 2, 2).simple, 10);
  assert.equal(movement(3, 3, 2, 3).simple, 10);
  assert.equal(movement(3, 5, 2, 5).free, 0);
  assert.deepEqual(movement(3, 7, 2, 7), { free: 15, simple: 30, maximum: 60, extra: 5 });
});
