import assert from "node:assert/strict";
import { test } from "node:test";
import { planRankSpells, type RankSpellTraining } from "./rank-spells";

const training: RankSpellTraining = {
  steps: [
    {
      schoolRank: 1,
      insightRank: 1,
      affinity: { affinity: null, deficiency: null, mahoAffinity: false },
    },
  ],
  learned: [],
  known: [],
  traits: [],
  catalog: [
    {
      id: "a",
      slug: "a",
      name: "A",
      description: "",
      rings: ["WATER"],
      tradition: "SHUGENJA",
      masteryLevel: 3,
      source: { sourcebook: "Test", page: 1 },
    },
  ],
};

test("une voie alternative accorde un sort, les suivantes aucun", () => {
  const plan = planRankSpells(training, 4, [2, 3], [], [], null);
  assert.deepEqual(
    plan.groups?.map((g) => [g.insightRank, g.schoolRank, g.remaining]),
    [
      [2, 2, 1],
      [4, 3, 3],
    ],
  );
});

test("les choix différés respectent le rang d’origine et la transition d’école", () => {
  const plan = planRankSpells(
    { ...training, steps: [{ ...training.steps[0], until: 4 }] },
    5,
    [],
    [],
    [],
    null,
  );
  assert.deepEqual(
    plan.groups?.map((g) => [g.insightRank, g.options.length]),
    [
      [2, 0],
      [3, 1],
    ],
  );
  assert.ok(planRankSpells(training, 3, [], [{ slug: "a", insightRank: 2 }], [], null).error);
  assert.ok(planRankSpells(training, 3, [], [{ slug: "a", insightRank: 3 }], ["a"], null).error);
  assert.equal(
    planRankSpells(training, 3, [], [{ slug: "a", insightRank: 3 }], [], null).groups?.[1]
      .remaining,
    2,
  );
});
