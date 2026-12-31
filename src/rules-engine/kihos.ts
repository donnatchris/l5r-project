import { z } from "zod";
import type { KihoType, KihoOrigin, Ring, SchoolType } from "@/generated/prisma/enums";
import type { Source } from "./creation/character-catalog";

export type KihoOption = {
  id: string;
  slug: string;
  name: string;
  description: string;
  type: KihoType;
  atemi: boolean;
  ring: Ring;
  masteryLevel: number;
  source: Source;
};
export const kihoRulesSchema = z.object({
  kiho: z
    .object({
      starting: z.int().positive(),
      perAdditionalSchoolRank: z.int().positive(),
      sourcePage: z.int().positive(),
    })
    .optional(),
});
export type KihoRules = z.infer<typeof kihoRulesSchema>["kiho"];
type School = { id: string; slug: string; types: SchoolType[]; kihoRules?: KihoRules };
export type KihoTraining = {
  steps: {
    school: School;
    schoolRank: number | null;
    insightRank: number | null;
    until?: number | null;
  }[];
  known: { kihoId: string; origin: KihoOrigin; insightRank: number | null; ring: Ring }[];
  catalog: KihoOption[];
  optional: boolean;
  friend: boolean;
};
// Absence of a grant rank denotes an XP purchase. Costs and origins are server-derived.
export const kihoChoiceSchema = z.strictObject({
  id: z.string().min(1).max(160),
  insightRank: z.int().positive().optional(),
});
export type KihoChoice = z.infer<typeof kihoChoiceSchema>;
type Group = {
  insightRank?: number;
  schoolRank: number;
  schoolId: string;
  remaining: number;
  options: (KihoOption & { cost: number })[];
};
type Acquisition = {
  kiho: KihoOption;
  cost: number;
  origin: KihoOrigin;
  schoolId: string;
  schoolRank: number;
  insightRank?: number;
};
const seven = "the-shrine-of-the-seven-thunders-monk";

export function startingKihoTraining(
  school: School | null,
  catalog: KihoOption[] = [],
  optional = false,
  friend = false,
): KihoTraining {
  return {
    steps: school ? [{ school, schoolRank: 1, insightRank: 1 }] : [],
    known: [],
    catalog,
    optional,
    friend,
  };
}

// Core pp. 231–233, 261, 266. Use current rings but the school rank of each grant.
export function planKihos(
  training: KihoTraining | undefined,
  rings: Record<Ring, number> | undefined,
  rank: number,
  choices: KihoChoice[] = [],
  paths: number[] = [],
  freeIds: string[] = [],
) {
  const groups: Group[] = [];
  const added: Acquisition[] = [];
  const result = (error?: string) => ({
    groups,
    added,
    error,
    cost: added.reduce((n, a) => n + a.cost, 0),
    singleElement: training?.steps.some(
      (step) => step.insightRank === 1 && step.school.slug === seven,
    ),
    incomplete: training?.steps.some(
      (s) => s.school.kihoRules && (!s.insightRank || !s.schoolRank),
    ),
  });
  const invalid = "Ce kiho est indisponible ou le nombre de choix autorisés est dépassé.";
  if (!training || !rings) return result(choices.length ? invalid : undefined);
  const { known, catalog, steps, optional, friend } = training;
  const currentRings = rings;
  const ids = new Set(known.map((k) => k.kihoId));
  for (const id of [...freeIds, ...choices.map((c) => c.id)]) {
    if (ids.has(id)) return result("Ce kiho est déjà connu ou sélectionné.");
    ids.add(id);
  }
  const firstChoice = choices.find((c) => c.insightRank === 1);
  const initial =
    known.find((k) => k.origin === "CREATION")?.ring ??
    catalog.find((k) => k.id === firstChoice?.id)?.ring;
  function offer(school: School, schoolRank: number, quota: number, insightRank?: number) {
    const grant = insightRank !== undefined;
    if (quota <= 0) return;
    const monk = school.types.includes("MONK");
    const ninja = !monk && school.types.includes("NINJA");
    const specialty = school.slug === seven;
    const rate = school.kihoRules || (friend && !ninja) ? 1 : monk ? 1.5 : 2;
    const options = catalog.flatMap((k) => {
      if (specialty && insightRank === 1 && initial && initial !== k.ring) return [];
      const bonus = specialty && (initial === k.ring || insightRank === 1) ? 1 : 0;
      const limit = monk
        ? currentRings[k.ring] + schoolRank + bonus
        : ninja
          ? schoolRank
          : currentRings[k.ring];
      if (k.masteryLevel > limit) return [];
      return [{ ...k, cost: grant ? 0 : Math.ceil(k.masteryLevel * rate) }];
    });
    const selected = choices.filter((c) => c.insightRank === insightRank);
    if (selected.length > quota) return;
    for (const choice of selected) {
      const kiho = options.find((k) => k.id === choice.id);
      if (kiho)
        added.push({
          kiho,
          cost: kiho.cost,
          origin: !grant ? "PURCHASE" : insightRank === 1 ? "CREATION" : "RANK",
          schoolId: school.id,
          schoolRank,
          insightRank,
        });
    }
    if (quota > selected.length)
      groups.push({
        schoolId: school.id,
        schoolRank,
        insightRank,
        remaining: quota - selected.length,
        options: options.filter((k) => !ids.has(k.id)),
      });
  }
  const totals = { MONK: 0, SHUGENJA: 0, NINJA: 0 };
  let active: { school: School; schoolRank: number } | undefined;
  for (const step of steps) {
    const { school, insightRank, until } = step;
    if (!step.schoolRank || !insightRank || insightRank > rank) continue;
    let schoolRank = step.schoolRank;
    const rules = school.kihoRules;
    for (let i = insightRank; i <= rank && i < (until ?? Infinity); i++) {
      if (paths.includes(i)) {
        if (i === rank) active = { school, schoolRank };
        continue;
      }
      if (i > insightRank) schoolRank++;
      if (i === rank) active = { school, schoolRank };
      if (rules) {
        const used = known.filter(
          (k) => k.insightRank === i && (k.origin === "CREATION" || k.origin === "RANK"),
        ).length;
        offer(
          school,
          schoolRank,
          (i === 1 ? rules.starting : rules.perAdditionalSchoolRank) - used,
          i,
        );
      }
    }
    for (const type of ["MONK", "SHUGENJA", "NINJA"] as const)
      if (school.types.includes(type)) totals[type] += schoolRank;
  }
  if (active) {
    const { school, schoolRank } = active;
    const type = school.types.includes("MONK")
      ? "MONK"
      : school.types.includes("NINJA")
        ? "NINJA"
        : "SHUGENJA";
    if (school.kihoRules || (optional && school.types.includes(type))) {
      const used = school.kihoRules
        ? known.filter((k) => k.origin === "PURCHASE").length
        : known.length + freeIds.length + choices.filter((c) => c.insightRank).length;
      offer(school, schoolRank, totals[type] - used);
    }
  }
  return result(added.length === choices.length ? undefined : invalid);
}
