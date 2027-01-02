import { z } from "zod";

import { Ring, type SpellTradition } from "@/generated/prisma/enums";

export const schoolAffinitySchema = z.object({ affinity: z.enum(Ring), deficiency: z.enum(Ring) });

export function getSchoolAffinityChoice(slug: string | undefined): "ANY" | "CHUDA" | null {
  if (slug === "isawa-shugenja-school") return "ANY";
  if (slug === "chuda-shugenja-school") return "CHUDA";
  return null;
}

export function resolveSpellAffinity(
  school: {
    affinity?: Ring | null;
    deficiency?: Ring | null;
    affinityChoice: "ANY" | "CHUDA" | null;
  },
  chosenRing?: Ring | "",
) {
  return {
    affinity: school.affinityChoice === "ANY" ? chosenRing || undefined : school.affinity,
    deficiency: school.affinityChoice === "CHUDA" ? chosenRing || undefined : school.deficiency,
    mahoAffinity: school.affinityChoice === "CHUDA",
  };
}

export function getSpellAffinityModifier(
  profile: ReturnType<typeof resolveSpellAffinity>,
  ring: Ring,
  tradition: SpellTradition,
) {
  if (profile.mahoAffinity) {
    if (tradition === "MAHO") return ring === "VOID" ? 0 : 1;
    if (profile.deficiency === undefined) return null;
    return ring === profile.deficiency ? -1 : 0;
  }
  if (profile.affinity === undefined || profile.deficiency === undefined) return null;
  return Number(ring === profile.affinity) - Number(ring === profile.deficiency);
}

export function getCastingSchoolRank(
  step: { schoolRank: number | null; insightRank: number | null },
  insightRank: number | undefined,
) {
  if (step.schoolRank === null) return null;
  const ranksSinceStep =
    step.insightRank === null || insightRank === undefined
      ? 0
      : Math.max(0, insightRank - step.insightRank);
  return step.schoolRank + ranksSinceStep;
}

export function getSpellTargetNumber(masteryLevel: number) {
  return 5 + 5 * masteryLevel;
}

// L5R 4e Core Rulebook, p. 163, Spell Slots. The Void Ring supplies a shared reserve.
export function getSpellSlotCapacity(ringRank: number | undefined) {
  return ringRank !== undefined && Number.isSafeInteger(ringRank) && ringRank >= 0
    ? ringRank
    : null;
}

export function canMarkSpellSlot(capacity: number | null, position: number, usedCount: number) {
  return capacity !== null && position >= 1 && position <= capacity && usedCount < capacity;
}

export function getSpellSlotReserves(element: Ring): Ring[] {
  return element === "VOID" ? ["VOID"] : [element, "VOID"];
}

export function getNextSpellSlot(capacity: number | null, usedPositions: readonly number[]) {
  if (capacity === null || usedPositions.length >= capacity) return null;
  for (let position = 1; position <= capacity; position++) {
    if (!usedPositions.includes(position)) return position;
  }
  return null;
}

export function getSpellCastingPool(
  ringRank: number | undefined,
  schoolRank: number | null,
  modifier: number | null,
  spellcraft = 0,
) {
  if (!ringRank || ringRank < 1 || !schoolRank || schoolRank < 1 || modifier === null) return null;
  return { rolled: ringRank + schoolRank + modifier + (spellcraft >= 5 ? 1 : 0), kept: ringRank };
}
