import assert from "node:assert/strict";
import test from "node:test";

import { spentExperience } from "./experience";

test("les XP dépensés suivent les coûts payés en création et en campagne", () => {
  assert.equal(
    spentExperience([
      { phase: "CREATION", kind: "INITIAL_BUDGET", amount: 40 },
      { phase: "CREATION", kind: "DISADVANTAGE_CREDIT", amount: 5 },
      { phase: "CREATION", kind: "PURCHASE", amount: -11 }, // Caractéristique avec réduction
      { phase: "CREATION", kind: "PURCHASE", amount: -2 }, // Compétence
      { phase: "CREATION", kind: "PURCHASE", amount: 0 }, // Rang offert
      { phase: "CAMPAIGN", kind: "AWARD", amount: 10 },
      { phase: "CAMPAIGN", kind: "PURCHASE", amount: -4 }, // Avantage
      { phase: "CAMPAIGN", kind: "REFUND", amount: 2 },
      { phase: "CAMPAIGN", kind: "ADJUSTMENT", amount: -1 },
    ]),
    15,
  );
});

test("le total est nul si le registre de création existe sans achat", () => {
  assert.equal(spentExperience([{ phase: "CREATION", kind: "INITIAL_BUDGET", amount: 40 }]), 0);
});

test("les achats de campagne seuls ne permettent pas de connaître le total historique", () => {
  assert.equal(spentExperience([{ phase: "CAMPAIGN", kind: "PURCHASE", amount: -4 }]), null);
});
