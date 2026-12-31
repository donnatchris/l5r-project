import assert from "node:assert/strict";
import { test } from "node:test";
import { compareByRank, rankHeading } from "./acquisition-order";

test("les katas sont regroupés par maîtrise puis triés par nom", () => {
  const items = [
    { name: "A", masteryLevel: 3 },
    { name: "Z", masteryLevel: 1 },
    { name: "É", masteryLevel: 1 },
  ].sort(compareByRank);
  assert.deepEqual(
    items.map((i) => i.name),
    ["É", "Z", "A"],
  );
  assert.deepEqual(
    items.map((item, i) => rankHeading(item, items[i - 1])),
    ["Maîtrise 1", null, "Maîtrise 3"],
  );
});

test("les techniques sans rang viennent après les rangs d’école connus", () => {
  const items = [
    { name: "B", rank: null },
    { name: "C", schoolRank: 4 },
    { name: "D", rank: 2 },
    { name: "A", rank: null },
  ].sort(compareByRank);
  assert.deepEqual(
    items.map((i) => i.name),
    ["D", "C", "A", "B"],
  );
  assert.deepEqual(
    items.map((item, i) => rankHeading(item, items[i - 1])),
    ["Rang 2", "Rang 4", "Rang non renseigné", null],
  );
});
