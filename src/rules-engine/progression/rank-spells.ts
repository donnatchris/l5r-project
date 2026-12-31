import { z } from "zod";
import type { SpellOption } from "../creation/character-catalog";
import { startingSpellIssue } from "../creation/catalog-rules";
import { getSpellAffinityModifier, type resolveSpellAffinity } from "../spell-rules";

export const rankSpellSchema = z.strictObject({
  insightRank: z.int().min(2),
  slug: z.string().min(1).max(160),
});
type RankSpell = z.infer<typeof rankSpellSchema>;
export type RankSpellTraining = {
  steps: {
    insightRank: number;
    schoolRank: number;
    until?: number | null;
    affinity: ReturnType<typeof resolveSpellAffinity>;
  }[];
  learned: RankSpell[];
  known: string[];
  traits: string[];
  catalog: SpellOption[];
};

// Core Rulebook pp. 104–105, 164, 246. Check mastery at the rank that
// granted each choice, even when the player completes it later.
export function planRankSpells(
  training: RankSpellTraining | undefined,
  rank: number,
  paths: number[],
  additions: RankSpell[],
  starting: string[],
  honor: number | null,
) {
  const groups: {
    insightRank: number;
    schoolRank: number;
    remaining: number;
    options: SpellOption[];
  }[] = [];
  const added: SpellOption[] = [];
  const known = new Set([...(training?.known ?? []), ...starting]);
  for (const { slug } of additions) {
    if (known.has(slug)) return { error: "Ce sort est déjà connu ou sélectionné." } as const;
    known.add(slug);
  }
  const empty = new Set<string>();
  if (training)
    for (const step of training.steps) {
      let schoolRank = step.schoolRank;
      for (
        let insightRank = step.insightRank + 1;
        insightRank <= rank && insightRank < (step.until ?? Infinity);
        insightRank++
      ) {
        const quota = !paths.includes(insightRank) ? 3 : insightRank === Math.min(...paths) ? 1 : 0;
        if (quota) schoolRank++;
        const saved = training.learned.filter((s) => s.insightRank === insightRank);
        const selected = additions.filter((s) => s.insightRank === insightRank);
        const remaining = quota - saved.length - selected.length;
        if (remaining < 0)
          return {
            error: "Trop de sorts pour ce rang. Vérifiez les sorts et la voie alternative.",
          } as const;
        if (!remaining && !selected.length) continue;
        const context = {
          phase: "CAMPAIGN" as const,
          selectedTraitSlugs: training.traits,
          schoolTypes: ["SHUGENJA"] as const,
          honorRank: honor == null ? undefined : Math.floor(honor / 10),
          effectiveRank: (
            spell: Pick<SpellOption, "tradition">,
            ring: SpellOption["rings"][number],
          ) => {
            const modifier = getSpellAffinityModifier(step.affinity, ring, spell.tradition);
            return modifier === null ? 0 : schoolRank + modifier;
          },
        };
        const eligible = training.catalog.filter((spell) =>
          spell.rings.some(
            (ring) =>
              !startingSpellIssue(
                spell,
                ring,
                step.affinity.mahoAffinity ? undefined : "SHUGENJA",
                empty,
                context,
              ),
          ),
        );
        for (const choice of selected) {
          const spell = eligible.find((s) => s.slug === choice.slug);
          if (!spell) return { error: "Ce sort est indisponible à ce rang d’école." } as const;
          added.push(spell);
        }
        if (remaining)
          groups.push({
            insightRank,
            schoolRank,
            remaining,
            options: eligible.filter((s) => !known.has(s.slug)),
          });
      }
    }
  if (added.length !== additions.length)
    return { error: "Ce rang ne donne pas accès à ces sorts." } as const;
  return { groups, added };
}
