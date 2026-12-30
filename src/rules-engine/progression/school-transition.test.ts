import assert from "node:assert/strict";
import { test } from "node:test";

import {
  calculateInsight,
  canActivateSchoolTransition,
  incompatibleSchoolTypes,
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
