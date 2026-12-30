import assert from "node:assert/strict";
import { test } from "node:test";

import { withVoidBonus } from "./dice";
import {
  canMarkSpellSlot,
  getCastingSchoolRank,
  getNextSpellSlot,
  getSpellAffinityModifier,
  getSpellCastingPool,
  getSpellSlotCapacity,
  getSpellSlotReserves,
  getSpellTargetNumber,
  resolveSpellAffinity,
} from "./spell-rules";

test("le ND dépend seulement du niveau de maîtrise", () => {
  assert.equal(getSpellTargetNumber(1), 10);
  assert.equal(getSpellTargetNumber(3), 20);
  assert.equal(getSpellTargetNumber(6), 35);
});

test("un sort garde les dés de l’anneau et applique l’affinité au rang d’école", () => {
  const profile = resolveSpellAffinity({
    affinity: "AIR",
    deficiency: "FIRE",
    affinityChoice: null,
  });
  const pool = (ring: "AIR" | "EARTH" | "FIRE") =>
    getSpellCastingPool(3, 2, getSpellAffinityModifier(profile, ring, "SHUGENJA"));

  assert.deepEqual(pool("EARTH"), { rolled: 5, kept: 3 });
  assert.deepEqual(pool("AIR"), { rolled: 6, kept: 3 });
  assert.deepEqual(pool("FIRE"), { rolled: 4, kept: 3 });
  assert.deepEqual(getSpellCastingPool(3, 1, -1), { rolled: 3, kept: 3 });
  assert.deepEqual(withVoidBonus(pool("AIR")!), { rolled: 7, kept: 4 });
});

test("l’affinité choisie par un Isawa peut être le Vide", () => {
  const school = { affinityChoice: "ANY", deficiency: null } as const;
  const profile = resolveSpellAffinity(school, "VOID");
  assert.equal(getSpellAffinityModifier(profile, "VOID", "SHUGENJA"), 1);
  assert.equal(getSpellAffinityModifier(profile, "EARTH", "SHUGENJA"), 0);
  assert.equal(getSpellAffinityModifier(resolveSpellAffinity(school), "VOID", "SHUGENJA"), null);
});

test("chez les Chuda, l’affinité et la faiblesse distinguent les sorts de mahō", () => {
  const profile = resolveSpellAffinity({ affinityChoice: "CHUDA" }, "WATER");
  assert.equal(getSpellAffinityModifier(profile, "WATER", "SHUGENJA"), -1);
  assert.equal(getSpellAffinityModifier(profile, "EARTH", "SHUGENJA"), 0);
  assert.equal(getSpellAffinityModifier(profile, "WATER", "MAHO"), 1);
  assert.equal(getSpellAffinityModifier(profile, "VOID", "MAHO"), 0);
});

test("le rang d’école progresse à partir du rang de Réputation de l’étape enregistrée", () => {
  const startingSchool = { schoolRank: 1, insightRank: 1 };
  const changedSchool = { schoolRank: 1, insightRank: 3 };
  assert.equal(getCastingSchoolRank(startingSchool, 2), 2);
  assert.equal(getCastingSchoolRank(changedSchool, 3), 1);
  assert.equal(getCastingSchoolRank(changedSchool, 4), 2);
  assert.equal(getCastingSchoolRank({ schoolRank: 2, insightRank: null }, 4), 2);
  assert.equal(getCastingSchoolRank({ schoolRank: null, insightRank: 3 }, 4), null);
});

test("un jet incomplet ne produit pas de groupement de dés", () => {
  assert.equal(getSpellCastingPool(undefined, 2, 0), null);
  assert.equal(getSpellCastingPool(3, null, 0), null);
  assert.equal(getSpellCastingPool(3, 2, null), null);
});

test("les emplacements correspondent au rang de l’anneau, y compris pour la réserve de Vide", () => {
  assert.equal(getSpellSlotCapacity(3), 3);
  assert.equal(getSpellSlotCapacity(2), 2);
  assert.equal(getSpellSlotCapacity(undefined), null);
});

test("cocher un emplacement exige une position valide et une place disponible", () => {
  assert.equal(canMarkSpellSlot(3, 3, 1), true);
  assert.equal(canMarkSpellSlot(3, 4, 1), false);
  assert.equal(canMarkSpellSlot(3, 2, 3), false);
  assert.equal(canMarkSpellSlot(3, 2, 4), false);
  assert.equal(canMarkSpellSlot(3, 0, 0), false);
  assert.equal(canMarkSpellSlot(null, 1, 0), false);
});

test("un sort utilise sa réserve élémentaire ou la réserve de Vide", () => {
  assert.deepEqual(getSpellSlotReserves("AIR"), ["AIR", "VOID"]);
  assert.deepEqual(getSpellSlotReserves("VOID"), ["VOID"]);
});

test("un jet prend le premier emplacement libre sans dépasser la capacité", () => {
  assert.equal(getNextSpellSlot(3, [2]), 1);
  assert.equal(getNextSpellSlot(3, [1, 3]), 2);
  assert.equal(getNextSpellSlot(2, [1, 2]), null);
  assert.equal(getNextSpellSlot(2, [1, 3]), null);
  assert.equal(getNextSpellSlot(null, []), null);
});
