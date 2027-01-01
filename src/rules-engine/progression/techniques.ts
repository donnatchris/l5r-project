import { togashiId } from "@/rules-engine/tattoos";
import { z } from "zod";
import type { SkillGroup } from "@/generated/prisma/enums";

export const learnedTechniqueSchema = z.strictObject({
  id: z.string().min(1),
  insightRank: z.int().min(2),
  schoolRank: z.int().min(2),
  schoolId: z.string(),
  schoolName: z.string(),
  name: z.string(),
  description: z.string(),
  source: z.strictObject({ sourcebook: z.string(), page: z.int().positive() }),
  path: z.string().optional(),
  requirements: z.string().optional(),
});
export type LearnedTechnique = z.infer<typeof learnedTechniqueSchema>;
export type TechniqueTraining = {
  learned: LearnedTechnique[];
  catalog: LearnedTechnique[];
};
export const techniqueEditsSchema = z.strictObject({
  add: z
    .array(z.strictObject({ id: z.string().min(1).max(160), insightRank: z.int().min(2) }))
    .max(100),
  remove: z.array(z.int().min(2)).max(100),
});

type Scores = {
  insightRank: number;
  earth: number;
  perception: number;
  honor: number | null;
  skills: readonly {
    slug: string;
    rank: number;
    group?: SkillGroup | null;
    selectedEmphases: string[];
  }[];
};

// Core Rulebook, pp. 245–246, 251–255. A path replaces exactly one school
// technique. Named family traditions alone are not entry requirements.
type Path = {
  schools: Record<string, number>;
  qualifies: (scores: Scores) => boolean;
};
function skill(slug: string, minimum: number, emphasis?: string) {
  return ({ skills }: Scores) =>
    skills.some(
      (s) =>
        s.slug === slug &&
        s.rank >= minimum &&
        (!emphasis || s.selectedEmphases.includes(emphasis)),
    );
}
export const alternatePaths: Record<string, Path> = {
  "crab-berserker": {
    schools: { "hida-bushi-school": 2, "hiruma-bushi-school": 2, "toritaka-bushi-school": 2 },
    qualifies: (s) => s.earth >= 4,
  },
  "oni-slayer": { schools: { "kuni-shugenja-school": 3 }, qualifies: skill("lore-shadowlands", 3) },
  "empress-guard": {
    schools: { "kakita-bushi-school": 3, "daidoji-iron-warrior": 4 },
    qualifies: (s) => s.perception >= 3,
  },
  "asahina-fetishist": {
    schools: { "asahina-shugenja-school": 2 },
    qualifies: (s) =>
      s.skills.some((x) => x.rank >= 3 && (x.group === "ARTISAN" || x.group === "CRAFT")),
  },
  "mirumoto-mountaineer": {
    schools: { "mirumoto-bushi-school": 2 },
    qualifies: skill("athletics", 3, "Escalade"),
  },
  "tamori-warrior-priest": {
    schools: { "tamori-shugenja-school": 4 },
    qualifies: (s) => s.skills.some((x) => x.rank >= 3 && x.group === "WEAPONS"),
  },
  "bishamons-chosen": { schools: { "kitsu-shugenja-school": 3 }, qualifies: skill("battle", 3) },
  "yoritomo-scoundrel": {
    schools: { "yoritomo-bushi-school": 2 },
    qualifies: (s) => skill("commerce", 2)(s) && skill("sailing", 2)(s),
  },
  "mantis-navigator": {
    schools: { "moshi-shugenja-school": 3, "kitsune-shugenja-school": 3 },
    qualifies: skill("sailing", 3, "Navigation"),
  },
  "shiba-yojimbo": { schools: { "shiba-bushi-school": 3 }, qualifies: (s) => (s.honor ?? 0) >= 50 },
  "isawa-tensai": { schools: { "isawa-shugenja-school": 2 }, qualifies: skill("lore-elements", 3) },
  "bitter-lies-swordsman": {
    schools: { "bayushi-bushi-school": 3 },
    qualifies: skill("kenjutsu", 3),
  },
  "shadow-hunter": { schools: { "soshi-shugenja-school": 3 }, qualifies: skill("stealth", 3) },
  "chuda-subversive": { schools: { "chuda-shugenja-school": 4 }, qualifies: skill("stealth", 3) },
  "shinjo-scout": {
    schools: { "moto-bushi-school": 2, "shinjo-bushi-school": 2 },
    qualifies: skill("stealth", 3),
  },
  "iuchi-traveler": {
    schools: { "iuchi-shugenja-school": 3, "horiuchi-shugenja-school": 3 },
    qualifies: (s) => skill("athletics", 2)(s) && skill("horsemanship", 2)(s),
  },
};

// The entry technique is already granted at the school step. The next
// school (including a pending transition) reserves its own entry rank.
export function techniqueInsightRank(
  step: { schoolRank: number | null; insightRank: number | null },
  schoolRank: number,
  nextSchoolAt?: number | null,
) {
  if (step.schoolRank === null || step.insightRank === null || schoolRank <= step.schoolRank)
    return null;
  const rank = step.insightRank + schoolRank - step.schoolRank;
  return nextSchoolAt != null && rank >= nextSchoolAt ? null : rank;
}

// Rank 1 is already granted at school entry. Older snapshots may also
// include the rank 3 and 5 techniques as explicit selections.
export function withAutomaticTechniques({ catalog, learned }: TechniqueTraining, rank: number) {
  const selected = [...learned];
  for (const t of catalog) {
    if (
      t.schoolId !== togashiId ||
      t.path ||
      ![3, 5].includes(t.schoolRank) ||
      t.insightRank > rank
    )
      continue;
    if (!selected.some((k) => k.id === t.id || k.insightRank === t.insightRank)) selected.push(t);
  }
  return selected;
}

export function planTechniques(
  training: TechniqueTraining | undefined,
  edits: z.infer<typeof techniqueEditsSchema> | undefined,
  scores: Scores,
) {
  const { catalog = [], learned = [] } = training ?? {};
  const { add = [], remove = [] } = edits ?? {};
  const kept = learned.filter((t) => !remove.includes(t.insightRank));
  if (
    kept.length + remove.length !== learned.length ||
    remove.some((rank) => rank <= scores.insightRank)
  )
    return { error: "Seules les techniques des rangs perdus peuvent être retirées." } as const;

  const eligible = catalog.filter(
    (t) =>
      t.insightRank <= scores.insightRank && (!t.path || alternatePaths[t.path]?.qualifies(scores)),
  );
  const selected = withAutomaticTechniques({ catalog, learned: kept }, scores.insightRank);
  for (const choice of add) {
    const technique = eligible.find(
      (t) => t.id === choice.id && t.insightRank === choice.insightRank,
    );
    if (
      !technique ||
      selected.some((t) => t.insightRank === choice.insightRank || t.id === choice.id)
    )
      return { error: "Cette technique est indisponible ou ce rang est déjà occupé." } as const;
    selected.push(technique);
  }
  if (
    add.some((choice) =>
      eligible.some(
        (t) =>
          !t.path &&
          t.insightRank < choice.insightRank &&
          !selected.some((other) => other.insightRank === t.insightRank),
      ),
    )
  )
    return { error: "Choisissez d’abord la technique du rang précédent." } as const;
  selected.sort((a, b) => a.insightRank - b.insightRank);
  const available = eligible.filter(
    (t) => !selected.some((other) => other.insightRank === t.insightRank || other.id === t.id),
  );
  const next = Math.min(...available.map((t) => t.insightRank));
  return { learned: selected, options: available.filter((t) => t.insightRank === next) };
}
