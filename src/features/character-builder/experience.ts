import type { CharacterExperienceEntry } from "@/generated/prisma/client";

export function spentExperience(
  entries: readonly Pick<CharacterExperienceEntry, "kind" | "phase" | "amount">[],
) {
  // A legacy character can have campaign entries and only a creation balance in its snapshot.
  if (!entries.some(({ kind, phase }) => kind === "INITIAL_BUDGET" && phase === "CREATION")) {
    return null;
  }

  return entries.reduce(
    (total, { kind, amount }) =>
      kind === "PURCHASE" || kind === "REFUND" ? total - amount : total,
    0,
  );
}
