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
export type DiceOptions = { explodeTens: boolean; rerollOnes: boolean };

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
    while (options.explodeTens && face === 10) {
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
