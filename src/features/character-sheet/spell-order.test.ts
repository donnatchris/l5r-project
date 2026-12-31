import assert from "node:assert/strict";
import { test } from "node:test";
import { filterSpells } from "./spell-order";

test("les sorts sont classés par maîtrise puis par nom, y compris après recherche", () => {
  const spells = [
    { name: "Éclair", masteryLevel: 3, rings: ["AIR", "FIRE"] },
    { name: "Vent", masteryLevel: 1, rings: ["AIR"] },
    { name: "Brise", masteryLevel: 1, rings: ["AIR"] },
    { name: "Onde", masteryLevel: 2, rings: ["WATER"] },
  ] satisfies Parameters<typeof filterSpells>[0];
  const names = (query: string) => filterSpells(spells, query).map((s) => s.name);
  assert.deepEqual(names(""), ["Brise", "Vent", "Onde", "Éclair"]);
  assert.deepEqual(names("air"), ["Brise", "Vent", "Éclair"]);
  assert.deepEqual(names("feu"), ["Éclair"]);
  assert.deepEqual(names("eclair"), ["Éclair"]);
  assert.deepEqual(names("maitrise 1"), ["Brise", "Vent"]);
});
