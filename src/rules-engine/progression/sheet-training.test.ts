import assert from "node:assert/strict";
import { test } from "node:test";

import { getAttributeRankCost } from "../creation/character-rules";
import { getSkillRankCost } from "../creation/skill-rules";
import { trainingRank } from "./sheet-training";

const paid = (id: string, fromRank: number, amount: number, refunded = false) => ({
  fromRank,
  toRank: fromRank + 1,
  experienceEntry: {
    id,
    phase: "CREATION" as const,
    amount,
    refund: refunded ? { id: `refund-${id}` } : null,
  },
});

test("les rangs achetés à la création se remboursent séparément en conservant le rang d’école", () => {
  const second = paid("rang2", 1, -2);
  const third = paid("rang3", 2, -3);
  assert.deepEqual(trainingRank(3, 1, [second, third]), {
    rank: 3,
    minimum: 1,
    legacyRank: 1,
    debits: [
      { id: "rang3", amount: 3 },
      { id: "rang2", amount: 2 },
    ],
  });
  assert.equal(trainingRank(3, 1, [second, paid("rang3", 2, -3, true)]).rank, 2);
  assert.deepEqual(trainingRank(3, 1, [paid("rang2", 1, -2, true), paid("rang3", 2, -3, true)]), {
    rank: 1,
    minimum: 1,
    legacyRank: 1,
    debits: [],
  });
});

test("un rang gratuit acquis en jeu reste acquis lorsqu’un rang payé est remboursé", () => {
  const advance = paid("rang2", 1, -2, true);
  assert.equal(
    trainingRank(2, 1, [advance, { fromRank: 2, toRank: 3, experienceEntry: null }]).rank,
    2,
  );
});

test("un ancien rang sans débit vérifiable peut être corrigé jusqu’au plancher", () => {
  const bundle = { ...paid("lot", 1, -5), toRank: 3 };
  assert.deepEqual(trainingRank(3, 1, [bundle]), {
    rank: 3,
    minimum: 1,
    legacyRank: 3,
    debits: [],
  });
  assert.equal(trainingRank(3, 1, [bundle], 2).rank, 2);
  assert.equal(trainingRank(3, 1, [bundle], 0).rank, 1);
});

test("les coûts de rang appliquent les remises et le désavantage documentés", () => {
  assert.equal(
    getAttributeRankCost("VOID", 3, [{ trait: { slug: "enlightened" }, choices: {} }]),
    16,
  );
  const blessing = [{ trait: { slug: "elemental-blessing" }, choices: { ring: "AIR" } }];
  assert.equal(getAttributeRankCost("AWARENESS", 3, blessing), 11);
  assert.equal(getAttributeRankCost("AGILITY", 3, blessing), 12);
  assert.equal(getSkillRankCost({ category: "HIGH", slug: "courtier" }, 3, true), 6);
  assert.equal(getSkillRankCost({ category: "HIGH", slug: "medicine" }, 3, true), 3);
  assert.equal(getSkillRankCost({ category: "HIGH", slug: "courtier" }, 3, false), 3);
});
