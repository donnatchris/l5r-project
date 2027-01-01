import { z } from "zod";
import type { TattooOrigin } from "@/generated/prisma/enums";

export const togashiId = "l5r-4e-core-togashi-tattooed-order";
const ranks = [1, 3, 5] as const;
export const tattooSchoolSchema = z.strictObject({
  sourcePage: z.literal(115),
  rules: z.string().trim().min(1),
  gains: z
    .array(z.strictObject({ rank: z.literal(ranks), count: z.literal(2) }))
    .length(3)
    .refine((gains) => gains.every((g, i) => g.rank === ranks[i])),
});
const slugs = [
  "balance",
  "bamboo",
  "blaze",
  "centipede",
  "crab",
  "crane",
  "dragon",
  "hawk",
  "ki-rin",
  "lion",
  "mantis",
  "mountain",
  "ocean",
  "phoenix",
  "scorpion",
  "spider",
  "storm",
  "void",
  "wind",
  "wolf",
] as const;
export const storedTattooSchema = z.strictObject({
  id: z.string(),
  slug: z.string().min(1),
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  sourcebookId: z.string().min(1),
  sourcePage: z.int().positive(),
  rules: z.strictObject({
    duration: z.enum(["ROUNDS", "HOUR", "HOURS_PER_RANK", "DAY_OR_STOP", "PERMANENT", "INSTANT"]),
    trigger: z.enum(["FREE_ACTION", "PASSIVE", "DOWN_WITH_VOID"]),
    intervalDays: z.literal([3, 7]).nullable(),
  }),
});
export const tattooSchema = storedTattooSchema
  .extend({
    slug: z.enum(slugs),
    sourcebookId: z.literal("l5r-4e-core"),
    sourcePage: z.literal([115, 116]),
  })
  .refine(({ id, slug, sourcePage, rules }) => {
    const limited = slug === "phoenix" ? 7 : slug === "ocean" ? 3 : null;
    const exceptions: Record<string, string> = {
      mantis: "PERMANENT",
      wolf: "HOURS_PER_RANK",
      crane: "HOUR",
      centipede: "DAY_OR_STOP",
    };
    const duration = limited ? "INSTANT" : (exceptions[slug] ?? "ROUNDS");
    return (
      id === "l5r-4e-core-tattoo-" + slug &&
      sourcePage === (slugs.indexOf(slug) < 13 ? 115 : 116) &&
      rules.duration === duration &&
      rules.intervalDays === limited &&
      rules.trigger ===
        (slug === "phoenix" ? "DOWN_WITH_VOID" : slug === "mantis" ? "PASSIVE" : "FREE_ACTION")
    );
  });
export const tattooCatalogSchema = z
  .array(tattooSchema)
  .length(20)
  .refine((rows) => new Set(rows.map((x) => x.id)).size === 20);
export type TattooOption = z.infer<typeof storedTattooSchema> & { sourcebookName?: string };
export const tattooChoiceSchema = z.strictObject({
  id: z.string().min(1).max(160),
  schoolRank: z.literal(ranks),
});
export type TattooChoice = z.infer<typeof tattooChoiceSchema>;
export type TattooTraining = {
  steps: { insightRank: number | null; schoolRank: number | null; until?: number | null }[];
  known: {
    tattooId: string;
    schoolRank: number | null;
    origin: TattooOrigin;
    active: boolean;
    used: boolean;
  }[];
  catalog: TattooOption[];
};
export function startingTattoos(schoolId?: string, catalog: TattooOption[] = []): TattooTraining {
  return {
    steps: schoolId === togashiId ? [{ insightRank: 1, schoolRank: 1 }] : [],
    known: [],
    catalog,
  };
}
export function planTattoos(
  training: TattooTraining | undefined,
  insight: number,
  choices: TattooChoice[] = [],
  free: string[] = [],
  remove: string[] = [],
) {
  const { steps = [], known = [], catalog = [] } = training ?? {};
  // The next school owns its entry rank. Unknown boundaries cannot establish an entitlement.
  let incomplete = false;
  let rank = 0;
  for (const { schoolRank, insightRank, until } of steps) {
    if (
      !schoolRank ||
      !insightRank ||
      until === null ||
      (until !== undefined && until <= insightRank)
    ) {
      incomplete = true;
      continue;
    }
    if (insight < insightRank) continue;
    const last = Math.min(insight, (until ?? Infinity) - 1);
    rank = Math.max(rank, schoolRank + last - insightRank);
  }
  const groups = ranks
    .filter((n) => n <= rank)
    .map((schoolRank) => ({
      schoolRank,
      remaining:
        2 - known.filter((k) => k.origin === "SCHOOL" && k.schoolRank === schoolRank).length,
    }));
  const taken = new Set(known.map((k) => k.tattooId));
  let error: string | undefined;
  if (
    remove.some(
      (id) =>
        !known.some(
          (k) => k.tattooId === id && k.origin === "SCHOOL" && (k.schoolRank ?? 0) > rank,
        ),
    )
  )
    error = "Seuls les dons des rangs perdus peuvent être retirés.";
  for (const id of free) {
    if (taken.has(id)) error = "Tatouage déjà acquis.";
    taken.add(id);
  }
  const added: (TattooChoice & { tattoo: TattooOption })[] = [];
  for (const choice of choices) {
    const group = groups.find((g) => g.schoolRank === choice.schoolRank);
    const tattoo = catalog.find((t) => t.id === choice.id);
    if (!group || group.remaining <= 0 || !tattoo || taken.has(choice.id)) {
      error = "Ce tatouage ou ce don d’école est indisponible.";
      break;
    }
    group.remaining--;
    taken.add(choice.id);
    added.push({ ...choice, tattoo });
  }
  const ordered = catalog.slice().sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const acquired = ordered.flatMap((tattoo) => {
    const k = known.find((k) => k.tattooId === tattoo.id);
    return k && !remove.includes(k.tattooId) ? [{ ...k, tattoo }] : [];
  });
  return {
    rank,
    groups,
    added,
    acquired,
    incomplete,
    error,
    options: ordered.filter((t) => !taken.has(t.id)),
  };
}
export type TattooPlan = ReturnType<typeof planTattoos>;
export const tattooActionSchema = z.strictObject({
  id: z.string().min(1).max(160),
  action: z.enum(["activate", "stop", "use", "reset"]),
});
export type TattooAction = z.infer<typeof tattooActionSchema>;
export function tattooControl(target: TattooPlan["acquired"][number]) {
  const { trigger, intervalDays } = target.tattoo.rules;
  if (trigger === "PASSIVE") return null;
  if (intervalDays) return target.used ? "reset" : "use";
  return target.active ? "stop" : "activate";
}
export function replacesActiveTattoo(target: TattooPlan["acquired"][number]) {
  const action = tattooControl(target);
  return (
    action === "activate" || (action === "use" && target.tattoo.rules.trigger === "FREE_ACTION")
  );
}
export function trackTattoo(plan: TattooPlan, change: TattooAction) {
  const target = plan.acquired.find((k) => k.tattooId === change.id);
  if (!target) return null;
  const action = tattooControl(target);
  if (action !== change.action) return null;
  return plan.acquired
    .map((k) => ({
      tattooId: k.tattooId,
      active: k === target ? action === "activate" : k.active && !replacesActiveTattoo(target),
      used: k === target ? action === "use" : k.used,
    }))
    .filter((k, i) => k.active !== plan.acquired[i].active || k.used !== plan.acquired[i].used);
}
export function tattooDuration(t: TattooOption, rank: number) {
  switch (t.rules.duration) {
    case "PERMANENT":
      return "Toujours actif";
    case "INSTANT":
      return t.rules.intervalDays === 7
        ? "Instantané · une fois par semaine"
        : "Instantané · une fois tous les trois jours";
    case "HOUR":
      return "1 heure";
    case "HOURS_PER_RANK":
      return rank ? rank + (rank === 1 ? " heure" : " heures") : "1 heure par rang d’école";
    case "DAY_OR_STOP":
      return "1 jour au plus · arrêt de plus d’une minute ou fin de l’effet → 12 h d’épuisement";
    case "ROUNDS":
      return rank ? 2 * rank + " rounds" : "2 × rang d’école en rounds";
  }
}
