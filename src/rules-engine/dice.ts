import { z } from "zod";

const counts = z
  .object({
    rolled: z.int().positive(),
    kept: z.int().positive(),
  })
  .refine(
    ({ rolled, kept }) => kept <= rolled,
    "Impossible de garder plus de dés que de dés lancés.",
  );

const poolSchema = z.union([
  counts,
  z
    .string()
    .trim()
    .regex(/^\d+g\d+$/i)
    .transform((notation) => {
      const [rolled, kept] = notation.split(/g/i).map(Number);
      return { rolled, kept };
    })
    .pipe(counts),
]);

export type DicePool = z.input<typeof poolSchema>;
export type DiceOptions = {
  hungryBlade?: boolean;
  explodeNines?: boolean;
  explodeTens: boolean;
  rerollOnes: boolean;
};

export function parseDicePool(pool: DicePool) {
  return poolSchema.parse(pool);
}

// Limit the number of dice rendered in the free-roll dialog.
export const maxCustomDice = 100;
export const customPoolSchema = z
  .object({
    rolled: z.coerce.number().int().min(1).max(maxCustomDice),
    kept: z.coerce.number().int().min(1).max(maxCustomDice),
  })
  .pipe(counts);

export const diceNotationSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return null;
    const match = /^(\d+)g(\d+)(?:\s*([+−-])\s*(\d+))?$/i.exec(value.trim());
    if (!match) return null;
    const [, rolled, kept, sign, amount] = match;
    const modifier = Number(amount ?? 0) * (sign === "-" || sign === "−" ? -1 : 1);
    return { pool: { rolled, kept }, modifier };
  },
  z.object({ pool: customPoolSchema, modifier: z.int() }),
);

export function getRankPool(rank: number | undefined) {
  return rank && rank > 0 ? { rolled: rank, kept: rank } : null;
}

export function getSkillDiceOptions(rank: number): DiceOptions {
  return { explodeTens: rank >= 1, rerollOnes: false };
}

export function withVoidBonus(pool: DicePool) {
  const { rolled, kept } = parseDicePool(pool);
  return { rolled: rolled + 1, kept: kept + 1 };
}

function rollD10() {
  return Math.floor(Math.random() * 10) + 1;
}

export function rollDice(
  pool: DicePool,
  options: DiceOptions & { modifier?: number },
  draw = rollD10,
) {
  const { rolled, kept } = parseDicePool(pool);
  const dice = Array.from({ length: rolled }, () => {
    let face = draw();
    const rerolled = options.rerollOnes && face === 1;
    if (rerolled) face = draw();

    const faces = [face];
    let value = face;
    // Hungry Blade, Core Rulebook p. 184. Only one 8/9 explosion per die.
    let lowExplosion = false;
    while (
      options.explodeTens &&
      (face === 10 ||
        (options.hungryBlade ? face >= 8 && !lowExplosion : options.explodeNines && face === 9))
    ) {
      if (face < 10) lowExplosion = true;
      face = draw();
      faces.push(face);
      value += face;
    }
    return { value, faces, rerolled };
  }).sort((a, b) => b.value - a.value);

  const best = dice.slice(0, kept);
  return {
    kept: best,
    discarded: dice.slice(kept),
    total: best.reduce((sum, die) => sum + die.value, options.modifier ?? 0),
  };
}

export function formatModifier(value: number) {
  return value ? ` ${value > 0 ? "+" : "−"} ${Math.abs(value)}` : "";
}

// Core Rulebook p. 77. Apply after all bonuses, including Void.
export function limitDice(rolled: number, kept: number, modifier = 0) {
  const extra = Math.max(0, rolled - 10);
  const converted = Math.min(Math.floor(extra / 2), Math.max(0, 10 - kept));
  kept += converted;
  if (kept >= 10) modifier += 2 * (extra - 2 * converted + kept - 10);
  return { pool: { rolled: Math.min(rolled, 10), kept: Math.min(kept, 10) }, modifier };
}
