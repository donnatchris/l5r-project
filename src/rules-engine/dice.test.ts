import assert from "node:assert/strict";
import { test } from "node:test";

import {
  diceNotationSchema,
  customPoolSchema,
  getRankPool,
  getSkillDiceOptions,
  parseDicePool,
  rollDice,
  withVoidBonus,
} from "./dice";

const plain = { explodeTens: false, rerollOnes: false };
const both = { explodeTens: true, rerollOnes: true };

function sequence(...faces: number[]) {
  return () => {
    const face = faces.shift();
    assert.ok(face, "Tirage supplémentaire inattendu");
    return face;
  };
}

test("les deux formats gardent les mêmes meilleurs dés, même à égalité", () => {
  const result = rollDice("4g3", plain, sequence(1, 10, 7, 1));
  assert.deepEqual(result, rollDice({ rolled: 4, kept: 3 }, plain, sequence(1, 10, 7, 1)));
  assert.equal(result.total, 18);
  assert.deepEqual(
    result.kept.map((die) => die.value),
    [10, 7, 1],
  );
  assert.equal(result.discarded.length, 1);
});

test("les explosions successives comptent pour un seul dé avant le tri", () => {
  const result = rollDice("3g1", { ...plain, explodeTens: true }, sequence(9, 10, 10, 1, 8));
  assert.equal(result.total, 21);
  assert.deepEqual(result.kept[0].faces, [10, 10, 1]);
});

test("chaque 1 initial est remplacé une seule fois", () => {
  const result = rollDice("2g2", { ...plain, rerollOnes: true }, sequence(1, 1, 1, 10));
  assert.equal(result.total, 11);
  assert.ok(result.kept.every((die) => die.rerolled));
});

test("un 10 de remplacement explose, un 1 après explosion reste acquis", () => {
  assert.equal(rollDice("2g2", both, sequence(1, 10, 10, 4, 10, 1)).total, 35);
});

test("rejette les jets mal formés ou impossibles", () => {
  for (const pool of ["2g3", "0g0", "2g0", "2g", "4g3+2", { rolled: 2.5, kept: 1 }]) {
    assert.throws(() => parseDicePool(pool));
  }
});

test("les traits et anneaux gardent autant de dés que leur rang", () => {
  assert.deepEqual(getRankPool(3), { rolled: 3, kept: 3 });
  assert.equal(getRankPool(undefined), null);
  assert.equal(getRankPool(0), null);
});

test("seuls les jets de compétence avec au moins un rang précochent les 10", () => {
  assert.deepEqual(getSkillDiceOptions(0), plain);
  for (const rank of [1, 5]) {
    assert.deepEqual(getSkillDiceOptions(rank), { explodeTens: true, rerollOnes: false });
  }
});

test("le jet libre valide les deux champs avant de lancer les dés", () => {
  assert.deepEqual(customPoolSchema.parse({ rolled: "4", kept: "3" }), { rolled: 4, kept: 3 });
  for (const [rolled, kept] of [
    ["", "1"],
    ["2", "3"],
    ["4", "0"],
    ["1.5", "1"],
    ["101", "1"],
  ]) {
    assert.equal(customPoolSchema.safeParse({ rolled, kept }).success, false);
  }
});

test("un point de Vide ajoute un dé lancé et un dé gardé pour ce jet seulement", () => {
  const pool = { rolled: 4, kept: 3 };
  assert.deepEqual(withVoidBonus(pool), { rolled: 5, kept: 4 });
  assert.deepEqual(pool, { rolled: 4, kept: 3 });
  const result = rollDice(withVoidBonus("4g3"), both, sequence(1, 10, 4, 8, 2, 6, 5));
  assert.deepEqual(
    result.kept.map((die) => die.value),
    [14, 8, 6, 5],
  );
  assert.equal(result.total, 33);
  assert.deepEqual(withVoidBonus("3g3"), { rolled: 4, kept: 4 });
});

test("les jets modifiables acceptent un bonus ou un malus", () => {
  for (const [notation, modifier] of [
    ["4g2", 0],
    ["4G2+5", 5],
    ["4g2 − 10", -10],
    ["4g2-2", -2],
  ] as const) {
    assert.deepEqual(diceNotationSchema.parse(notation), {
      pool: { rolled: 4, kept: 2 },
      modifier,
    });
  }
  for (const invalid of ["", "3g4", "0g0", "3g2+", "3g2+1g0", "101g2", "3g2+1.5"]) {
    assert.equal(diceNotationSchema.safeParse(invalid).success, false);
  }
});
