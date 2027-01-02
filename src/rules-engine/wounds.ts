import { allowedSourcebooksSchema } from "@/rules-engine/sourcebooks";
import { z } from "zod";

export const woundMultipliers = [2, 3, 4, 5] as const;
export type TWoundMultiplier = (typeof woundMultipliers)[number];
export const defaultWoundMultiplier: TWoundMultiplier = 2;
export const woundMultiplierSchema = z.literal(woundMultipliers);

export const healthChangeSchema = z.union([
  z.strictObject({
    woundMultiplier: woundMultiplierSchema.nullable(),
    allowOptionalKihos: z.boolean().optional(),
    allowFreeAdditions: z.boolean().optional(),
    allowedSourcebookIds: allowedSourcebooksSchema.optional(),
  }),
  z
    .strictObject({ lost: z.int32().nonnegative(), healed: z.int32().nonnegative() })
    .refine(({ lost, healed }) => lost !== healed),
]);
export type HealthChange = z.infer<typeof healthChangeSchema>;

export function adjustWounds(wounds: number, lost: number, healed: number, maxWounds: number) {
  const current = Math.min(wounds, maxWounds);
  return Math.min(maxWounds, Math.max(0, current + lost - healed));
}

// L5R 4e, Core Rulebook (VO), pp. 82, 84. Fiche de personnage VF, p. 1.
const ranks = [
  ["Indemne", 0, ""],
  ["Égratigné", 3, ""],
  ["Légèrement blessé", 5, ""],
  ["Blessé", 10, ""],
  ["Gravement blessé", 15, ""],
  ["Impotent", 20, "Actions de mouvement un cran plus difficiles"],
  ["Épuisé", 40, "1 point de Vide par action gratuite, aucun mouvement ni autre action"],
  ["Hors de combat", null, "Inconscient, aucune action possible"],
] as const;

export function getHealth(
  earth: number,
  multiplier: TWoundMultiplier,
  wounds: number,
  traits: readonly string[] = [],
) {
  const effectiveEarth = earth - Number(traits.includes("bad-health")); // p. 156
  const permanent = traits.includes("permanent-wound"); // p. 161
  const reduction = traits.includes("strength-of-the-earth") ? 3 : 0; // p. 154
  const increase = traits.includes("low-pain-threshold") ? 5 : 0; // p. 160
  // Only recoverable damage is stored. The permanent rank stays full even after healing.
  const healthy = permanent ? 0 : effectiveEarth * 5;
  const perRank = effectiveEarth * multiplier;
  const levels = ranks.map(([name, base, restriction], index) => {
    const capacity = index === 0 ? healthy : perRank;
    const threshold = healthy + index * perRank;
    return {
      name,
      restriction,
      penalty: base ? Math.max(0, base + increase - reduction) : base,
      capacity,
      threshold,
      remaining: Math.max(0, Math.min(capacity, threshold - wounds)),
    };
  });
  const maxWounds = levels[levels.length - 1].threshold;
  const current = levels.find((level) => level.capacity > 0 && wounds <= level.threshold);
  const modifiers = [
    permanent && "Blessure permanente (Indemne rempli)",
    reduction && "Force de la Terre (−3 au malus)",
    increase && "Faible résistance à la douleur (+5 au malus)",
    effectiveEarth !== earth && "Mauvaise santé (Terre −1)",
    traits.includes("quick-healer") && "Guérison rapide (Constitution +2 au repos)",
  ].filter(Boolean);
  return {
    levels,
    maxWounds,
    current,
    modifiers,
    effectiveEarth,
    remaining: Math.max(0, maxWounds - wounds),
  };
}

// Core Rulebook, pp. 84, 152.
export function nightRecovery(stamina: number, insightRank: number, traits: readonly string[]) {
  return (stamina + (traits.includes("quick-healer") ? 2 : 0)) * 2 + insightRank;
}

// Core Rulebook p. 116. Down begins after the Crippled track is full.
export function phoenixThreshold(
  earth: number,
  multiplier: TWoundMultiplier,
  wounds: number,
  traits: string[],
  voidPoints: number | null,
) {
  return (
    (voidPoints ?? 0) > 0 &&
    wounds > getHealth(earth, multiplier, wounds, traits).levels[5].threshold
  );
}
