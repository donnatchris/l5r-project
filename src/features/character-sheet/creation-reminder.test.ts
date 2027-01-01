import assert from "node:assert/strict";
import test from "node:test";

import { remainingCreationChoices } from "./creation-reminder";

const school = {
  spellRules: {
    text: "Deux sorts de Terre",
    entries: [{ kind: "ELEMENT_CHOICE" as const, ring: "EARTH" as const, count: 2 }],
  },
};

test("le rappel déduit les choix enregistrés et réunit les choix de départ", () => {
  assert.equal(
    remainingCreationChoices({
      startingSpells: { school, choices: { 0: { ring: "EARTH", slugs: ["a"] } } },
      kihos: [{ insightRank: 1, remaining: 2 }],
      tattooSteps: [{ insightRank: 1 }],
      tattoos: [{ schoolRank: 1, remaining: 1 }],
    }),
    "1 sort, 2 kiho et 1 tatouage",
  );
});

test("aucun rappel pour les achats en XP et les rangs ultérieurs", () => {
  assert.equal(
    remainingCreationChoices({
      startingSpells: { school, choices: { 0: { ring: "EARTH", slugs: ["a", "b"] } } },
      kihos: [{ remaining: 3 }, { insightRank: 2, remaining: 1 }],
      tattooSteps: [{ insightRank: 1 }],
      tattoos: [
        { schoolRank: 1, remaining: 0 },
        { schoolRank: 3, remaining: 2 },
      ],
    }),
    "",
  );
  assert.equal(remainingCreationChoices({}), "");
});

test("une école de tatoueurs rejointe après la création ne déclenche pas le rappel", () => {
  assert.equal(
    remainingCreationChoices({
      tattooSteps: [{ insightRank: 2 }],
      tattoos: [{ schoolRank: 1, remaining: 2 }],
    }),
    "",
  );
});
