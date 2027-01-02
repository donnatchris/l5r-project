import assert from "node:assert/strict";
import { test } from "node:test";
import { currencyChangeSchema } from "./schemas";

test("les trois soldes acceptent zéro et les entiers compatibles avec Decimal(12, 3)", () => {
  for (const name of ["koku", "bu", "zeni"]) {
    for (const amount of [0, 12, 999_999_999]) {
      assert.deepEqual(currencyChangeSchema.parse({ name, amount }), { name, amount });
    }
  }
  for (const amount of [-1, 0.5, 1_000_000_000, "", null]) {
    assert.equal(currencyChangeSchema.safeParse({ name: "bu", amount }).success, false);
  }
  assert.equal(currencyChangeSchema.safeParse({ name: "xp", amount: 1 }).success, false);
});
