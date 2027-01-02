import assert from "node:assert/strict";
import { test } from "node:test";
import { orderSpellElements } from "./spell-order";
import { filterCatalog } from "../catalog/catalog-order";

test("les sorts sont classés par maîtrise puis par nom, y compris après recherche", () => {
  const spells = [
    { name: "Éclair", masteryLevel: 3, rings: ["AIR", "FIRE"] },
    { name: "Vent", masteryLevel: 1, rings: ["AIR"] },
    { name: "Brise", masteryLevel: 1, rings: ["AIR"] },
    { name: "Onde", masteryLevel: 2, rings: ["WATER"] },
  ] satisfies Parameters<typeof filterCatalog>[0];
  const names = (query: string) => filterCatalog(spells, query).map((s) => s.name);
  assert.deepEqual(names(""), ["Brise", "Vent", "Onde", "Éclair"]);
  assert.deepEqual(names("air"), ["Brise", "Vent", "Éclair"]);
  assert.deepEqual(names("feu"), ["Éclair"]);
  assert.deepEqual(names("eclair"), ["Éclair"]);
  assert.deepEqual(names("maitrise 1"), ["Brise", "Vent"]);
});

test("la recherche et l’onglet se combinent pour les sorts et les capacités à un seul élément", () => {
  const options = [
    { name: "Éclair", rings: ["AIR", "FIRE"], masteryLevel: 2 },
    { name: "Flamme", ring: "FIRE", masteryLevel: 1 },
    { name: "Vent", ring: "AIR", masteryLevel: 1 },
  ] satisfies Parameters<typeof filterCatalog>[0];
  assert.deepEqual(filterCatalog(options, " maitrise 1 ", "FIRE"), [options[1]]);
  assert.deepEqual(filterCatalog(options, "éclair", "AIR"), [options[0]]);
  assert.deepEqual(filterCatalog(options, "eclair", "FIRE"), [options[0]]);
  assert.deepEqual(filterCatalog(options, "", "VOID"), []);
});

test("les techniques se cherchent par école et rang, les entrées sans classement par nom", () => {
  const options = [
    { name: "A", schoolName: "École du Dragon", rank: null },
    { name: "B", schoolName: "École du Dragon", rank: 2 },
  ];
  assert.deepEqual(filterCatalog(options, "ecole"), [options[1], options[0]]);
  assert.deepEqual(filterCatalog(options, "rang 2"), [options[1]]);
  assert.deepEqual(filterCatalog([{ name: "Z" }, { name: "É" }], ""), [
    { name: "É" },
    { name: "Z" },
  ]);
});

test("l’affinité ouvre la liste et la faiblesse la termine sans déplacer les autres éléments entre eux", () => {
  const elements = [
    { key: "AIR" },
    { key: "EARTH" },
    { key: "FIRE" },
    { key: "WATER" },
    { key: "VOID" },
  ] as const;
  const profile = { affinity: "WATER", deficiency: "AIR", mahoAffinity: false } as const;
  const keys = (rows: readonly { key: string }[]) => rows.map(({ key }) => key);
  assert.deepEqual(keys(orderSpellElements(elements, profile)), [
    "WATER",
    "EARTH",
    "FIRE",
    "VOID",
    "AIR",
  ]);
  assert.deepEqual(
    keys(orderSpellElements(elements, { ...profile, mahoAffinity: true, affinity: null })),
    ["EARTH", "FIRE", "WATER", "VOID", "AIR"],
  );
  assert.deepEqual(keys(orderSpellElements(elements, null)), [
    "AIR",
    "EARTH",
    "FIRE",
    "WATER",
    "VOID",
  ]);
});
