import type { SchoolType } from "@/generated/prisma/enums";
import { getSkillInsightBonus } from "../creation/skill-rules";

type InsightSkill = Parameters<typeof getSkillInsightBonus>[0][number];

export function calculateInsight(
  rings: Readonly<Record<string, number>>,
  skills: readonly InsightSkill[],
) {
  const insight =
    Object.values(rings).reduce((sum, rank) => sum + rank * 10, 0) +
    skills.reduce((sum, skill) => sum + skill.rank, 0) +
    getSkillInsightBonus(skills);
  return { insight, insightRank: insight < 150 ? 1 : Math.floor((insight - 150) / 25) + 2 };
}

export function incompatibleSchoolTypes(
  history: readonly SchoolType[],
  target: readonly SchoolType[],
) {
  return (
    (history.includes("BUSHI") && target.includes("SHUGENJA")) ||
    (history.includes("SHUGENJA") && target.includes("BUSHI"))
  );
}

export function canActivateSchoolTransition(
  currentInsightRank: number,
  nextInsightRank: number,
  schoolSkillsComplete: boolean,
) {
  return currentInsightRank >= nextInsightRank && schoolSkillsComplete;
}

// The next school owns its entry rank, including a reserved transition
// (Core Rulebook, pp. 151–152, Multiple Schools).
export function schoolRankAt(
  {
    schoolRank,
    insightRank,
    until,
  }: {
    schoolRank: number | null;
    insightRank: number | null;
    until?: number | null;
  },
  currentInsightRank: number | undefined,
) {
  if (!schoolRank || !insightRank || until === null || currentInsightRank === undefined)
    return null;
  const last = Math.min(currentInsightRank, (until ?? Infinity) - 1);
  return last < insightRank ? null : schoolRank + last - insightRank;
}
