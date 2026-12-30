import { z } from "zod";

export const rankCorrectionsSchema = z.object({
  skills: z.record(z.string(), z.int().min(0).max(10)).optional(),
  attributes: z.record(z.string(), z.int().min(2).max(10)).optional(),
});

type Purchase = {
  fromRank: number;
  toRank: number;
  experienceEntry: {
    id: string;
    phase: "CREATION" | "CAMPAIGN";
    amount: number;
    refund: { id: string } | null;
  } | null;
};

export function trainingRank(
  startingRank: number,
  grantedRank: number,
  purchases: readonly Purchase[],
  correction?: number,
) {
  // Any historical bundle without an individual debit stays in the legacy rank.
  const recorded = purchases.filter(
    ({ fromRank, toRank, experienceEntry }) => toRank === fromRank + 1 && experienceEntry !== null,
  );
  const recordedAtCreation = recorded.filter(
    ({ experienceEntry }) => experienceEntry?.phase === "CREATION",
  ).length;
  const legacyRank = Math.max(grantedRank, correction ?? startingRank - recordedAtCreation);
  const grantsInPlay = purchases.filter(({ experienceEntry }) => experienceEntry === null).length;
  const active = recorded.filter(({ experienceEntry }) => !experienceEntry?.refund);
  return {
    rank: legacyRank + grantsInPlay + active.length,
    minimum: grantedRank + grantsInPlay,
    legacyRank,
    debits: active
      .flatMap(({ experienceEntry }) =>
        experienceEntry ? [{ id: experienceEntry.id, amount: -experienceEntry.amount }] : [],
      )
      .reverse(),
  };
}
