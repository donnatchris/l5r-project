import assert from "node:assert/strict";
import { test } from "node:test";

import {
  calculateInsight,
  canActivateSchoolTransition,
  incompatibleSchoolTypes,
  schoolRankAt,
} from "./school-transition";

test("le prochain rang et la maîtrise des compétences conditionnent l’activation", () => {
  assert.deepEqual(
    calculateInsight({ AIR: 3, EARTH: 3, FIRE: 3, WATER: 2, VOID: 3 }, [
      { rank: 10, masteries: [] },
    ]),
    { insight: 150, insightRank: 2 },
  );
  assert.equal(canActivateSchoolTransition(1, 2, true), false);
  assert.equal(canActivateSchoolTransition(3, 2, false), false);
  assert.equal(canActivateSchoolTransition(3, 2, true), true);
  assert.equal(incompatibleSchoolTypes(["BUSHI", "COURTIER"], ["SHUGENJA"]), true);
  assert.equal(incompatibleSchoolTypes(["SHUGENJA"], ["BUSHI"]), true);
  assert.equal(incompatibleSchoolTypes(["COURTIER"], ["BUSHI"]), false);
});

test("chaque école conserve les rangs acquis avant le changement d’école", () => {
  const initial = { schoolRank: 1, insightRank: 1 };
  const active = { schoolRank: 1, insightRank: 4 };
  assert.equal(schoolRankAt(initial, 3), 3);
  assert.equal(schoolRankAt({ ...initial, until: 4 }, 5), 3);
  assert.equal(schoolRankAt(active, 4), 1);
  assert.equal(schoolRankAt(active, 5), 2);
  assert.equal(schoolRankAt({ ...active, until: 6 }, 7), 2);
});

test("une étape incomplète ou incohérente ne donne pas de rang fictif", () => {
  const step = { schoolRank: 2, insightRank: 4 };
  assert.equal(schoolRankAt(step, 5), 3);
  assert.equal(schoolRankAt(step, undefined), null);
  assert.equal(schoolRankAt(step, 3), null);
  assert.equal(schoolRankAt({ ...step, until: 4 }, 5), null);
  assert.equal(schoolRankAt({ ...step, until: null }, 5), null);
  assert.equal(schoolRankAt({ ...step, schoolRank: null }, 5), null);
  assert.equal(schoolRankAt({ ...step, insightRank: null }, 5), null);
});
