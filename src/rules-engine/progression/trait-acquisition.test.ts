import assert from "node:assert/strict";
import test from "node:test";

import {
  evaluateTraitAcquisition,
  type CampaignTrait,
  type TraitAcquisition,
} from "./trait-acquisition";

const trait: CampaignTrait = {
  id: "trait",
  slug: "trait",
  name: "Avantage",
  description: "",
  kind: "ADVANTAGE",
  subtype: "SOCIAL",
  basePoints: 5,
  source: { sourcebook: "Core Rulebook", page: 146 },
  pricing: { modifiers: [{ kind: "ADJUST", delta: -1, when: { affiliationSlugs: ["crane"] } }] },
};
const acquisition: TraitAcquisition = {
  traitId: trait.id,
  choices: {},
  mode: "PURCHASE",
  gmApproved: true,
  note: "Acquisition justifiée dans la campagne.",
};
const context = {
  ownedTraits: [],
  availableXp: 4,
  affiliationSlugs: ["crane"],
  choiceAffiliationSlugs: ["crane"],
};

test("un achat respecte le coût ajusté et le solde d’XP", () => {
  const { issues, cost, awarded } = evaluateTraitAcquisition(trait, acquisition, context);
  assert.deepEqual({ issues, cost, awarded }, { issues: [], cost: 4, awarded: 0 });
  assert.match(
    evaluateTraitAcquisition(trait, acquisition, { ...context, availableXp: 3 }).issues.join(" "),
    /budget/,
  );
});

test("une récompense ou un désavantage ne modifie pas le solde d’XP", () => {
  const noBudget = { ...context, availableXp: -1 };
  for (const result of [
    evaluateTraitAcquisition(trait, { ...acquisition, mode: "GRANT" }, noBudget),
    evaluateTraitAcquisition(
      { ...trait, kind: "DISADVANTAGE", subtype: "PHYSICAL" },
      acquisition,
      noBudget,
    ),
  ]) {
    const { issues, cost, awarded } = result;
    assert.deepEqual({ issues, cost, awarded }, { issues: [], cost: 0, awarded: 0 });
  }
});

test("la progression exige les circonstances propres à la catégorie et l’accord du MJ", () => {
  const physical = { ...trait, subtype: "PHYSICAL" } as const;
  assert.match(
    evaluateTraitAcquisition(physical, { ...acquisition, note: "" }, context).issues.join(" "),
    /exceptionnelles/,
  );
  assert.match(
    evaluateTraitAcquisition(trait, { ...acquisition, gmApproved: false }, context).issues.join(
      " ",
    ),
    /accord du MJ/,
  );
  assert.deepEqual(
    evaluateTraitAcquisition({ ...trait, subtype: "MENTAL" }, { ...acquisition, note: "" }, context)
      .issues,
    [],
  );
});

test("les prérequis, exclusions dans les deux sens et doublons s’appliquent en campagne", () => {
  const owned = {
    id: "other",
    slug: "other",
    choices: {},
    prerequisites: { excludesTraitSlugs: ["trait"] },
  };
  for (const result of [
    evaluateTraitAcquisition(
      { ...trait, prerequisites: { requiresTraitSlugs: ["missing"] } },
      acquisition,
      context,
    ),
    evaluateTraitAcquisition(trait, acquisition, { ...context, ownedTraits: [owned] }),
    evaluateTraitAcquisition(trait, acquisition, {
      ...context,
      ownedTraits: [{ ...owned, id: trait.id, prerequisites: undefined }],
    }),
  ]) {
    assert.ok(result.issues.length);
  }
});
