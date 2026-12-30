import type { Attribute, SkillCategory, SkillGroup } from "../../generated/prisma/enums";
import {
  skillMasteryEffectsSchema,
  skillRankSchema,
  type SchoolSkillRequirementCriterion,
  type SkillFilter,
} from "./skill-schemas";

type SkillClassification = {
  id: string;
  category: SkillCategory | null;
  group: SkillGroup | null;
  lowUse: boolean;
};

type Mastery = { rank: number; description: string; sourcePage: number; effects?: unknown };

const rankTenMastery = {
  rank: 10,
  description: "Accorde une augmentation gratuite à tous les jets effectués avec cette compétence.",
  sourcebookId: "l5r-4e-core",
  sourcePage: 133,
} as const;

export const skillEmphasisRule = {
  experienceCost: 2,
  sourcebookId: "l5r-4e-core",
  sourcePage: 133,
} as const;

// Core Rulebook, pp. 104, 161.
export function getSkillRankCost(
  skill: { category: SkillCategory | null; slug: string },
  toRank: number,
  obtuse: boolean,
) {
  const doubled =
    obtuse && skill.category === "HIGH" && !["investigation", "medicine"].includes(skill.slug);
  return skillRankSchema.parse(toRank) * (doubled ? 2 : 1);
}

export function getSkillBaseRolls(
  usualAttributes: readonly Attribute[],
  attributes: Partial<Record<Attribute, number>>,
  skillRank: number,
) {
  return usualAttributes.map((attribute) => {
    const rank = attributes[attribute];
    return {
      attribute,
      pool: rank === undefined ? null : { rolled: rank + skillRank, kept: rank },
    };
  });
}

export function getSkillEmphasisLimit(rank: number): number {
  return rank === 0 ? 0 : Math.ceil(skillRankSchema.parse(rank) / 2);
}

export function matchesSkillFilter(skill: SkillClassification, filter: SkillFilter): boolean {
  const category = skill.lowUse ? "LOW" : skill.category;
  if (!category && !skill.group) return false;
  if (filter.excludeLow && (!category || category === "LOW")) return false;
  return (
    filter.anyOf?.some((criterion) =>
      "category" in criterion ? criterion.category === category : criterion.group === skill.group,
    ) ?? true
  );
}

export function getSkillMasteries<T extends Mastery>(masteries: readonly T[], rank: number) {
  skillRankSchema.parse(rank);
  const unlocked = masteries.filter((mastery) => mastery.rank <= rank);
  return rank === 10 ? [...unlocked, rankTenMastery] : unlocked;
}

export function getSkillInsightBonus(
  skills: readonly { rank: number; masteries: readonly Mastery[] }[],
): number {
  return skills.reduce((total, { rank, masteries }) => {
    skillRankSchema.parse(rank);
    return masteries
      .filter((mastery) => mastery.rank <= rank)
      .reduce((bonus, mastery) => {
        if (mastery.effects == null) return bonus;
        return skillMasteryEffectsSchema
          .parse(mastery.effects)
          .reduce((sum, effect) => sum + effect.amount, bonus);
      }, total);
  }, 0);
}

export function evaluateSchoolSkillRequirements(
  named: readonly { skillId: string; minRank: number; emphasisId: string | null }[],
  criteria: readonly SchoolSkillRequirementCriterion[],
  acquired: readonly { skill: SkillClassification; rank: number; emphasisIds: readonly string[] }[],
): boolean {
  const meetsNamed = named.every(({ skillId, minRank, emphasisId }) =>
    acquired.some(
      ({ skill, rank, emphasisIds }) =>
        skill.id === skillId &&
        rank >= minRank &&
        (!emphasisId || emphasisIds.includes(emphasisId)),
    ),
  );
  return (
    meetsNamed &&
    criteria.every(({ count, minRank, filter }) => {
      const eligible = acquired.filter(
        ({ skill, rank }) => rank >= minRank && matchesSkillFilter(skill, filter),
      );
      return new Set(eligible.map(({ skill }) => skill.id)).size >= count;
    })
  );
}
