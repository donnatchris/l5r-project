import assert from "node:assert/strict";
import { test } from "node:test";

import { currentInitiativeSchema } from "./schemas";

test("l’initiative actuelle distingue une case effacée, zéro et les scores négatifs", () => {
  for (const score of [null, 0, -12, 47]) {
    assert.equal(currentInitiativeSchema.parse(score), score);
  }
  for (const value of ["", "12", 1.5, 2147483648, undefined]) {
    assert.equal(currentInitiativeSchema.safeParse(value).success, false);
  }
});
