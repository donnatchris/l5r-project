import type { Ring } from "@/generated/prisma/enums";
import type { resolveSpellAffinity } from "@/rules-engine/spell-rules";

export function orderSpellElements<T extends { key: Ring }>(
  elements: readonly T[],
  profile: ReturnType<typeof resolveSpellAffinity> | null,
) {
  const priority = ({ key }: T) =>
    key === profile?.deficiency ? 1 : !profile?.mahoAffinity && key === profile?.affinity ? -1 : 0;
  return [...elements].sort((a, b) => priority(a) - priority(b));
}

export { compareByRank as compareSpells } from "./acquisition-order";
