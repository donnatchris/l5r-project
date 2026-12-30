import { z } from "zod";

import { Attribute, type SkillCategory, type SkillEmphasisMode } from "@/generated/prisma/enums";
import { getAttributeRankCost, getRings } from "../creation/character-rules";
import {
  getSkillEmphasisLimit,
  getSkillRankCost,
  skillEmphasisRule,
} from "../creation/skill-rules";
import { calculateInsight } from "./school-transition";

const key = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/);
export const socialScoreSchema = z.enum(["honor", "glory", "status"]);
export const stepSchema = z.union([z.literal(-1), z.literal(1)]);

const emphasisChoiceSchema = z.union([
  z.strictObject({ id: key }),
  z.strictObject({ name: z.string().trim().min(1).max(100) }),
]);

export const sheetDraftSchema = z.strictObject({
  name: z.string().max(100).optional(),
  xp: z.int().min(-2147483648).max(2147483647),
  social: z.partialRecord(socialScoreSchema, z.int().min(0).max(100)),
  attributes: z.partialRecord(z.enum(Attribute), z.int().min(2).max(10)),
  skills: z.record(key, z.int().min(0).max(10)),
  emphases: z.array(z.strictObject({ skillId: key, choice: emphasisChoiceSchema })).max(500),
});

export type SheetDraft = z.infer<typeof sheetDraftSchema>;
export type SocialScore = z.infer<typeof socialScoreSchema>;
export type Step = z.infer<typeof stepSchema>;
export type EmphasisChoice = z.infer<typeof emphasisChoiceSchema>;

export const emptySheetDraft: SheetDraft = {
  xp: 0,
  social: {},
  attributes: {},
  skills: {},
  emphases: [],
};

type Rank = {
  rank: number;
  minimum: number;
  legacyRank: number;
  debits: { id: string; amount: number }[];
};

export type DraftSkill = {
  id: string;
  name: string;
  slug: string;
  category: SkillCategory | null;
  emphasisMode: SkillEmphasisMode;
  emphases: { id: string; name: string }[];
  masteries: Parameters<typeof calculateInsight>[1][number]["masteries"];
  usualAttributes: Attribute[];
};

type TrainedSkill = DraftSkill & Rank & { schoolSkill: boolean; selectedEmphases: string[] };

export type SheetDraftBase = {
  name: string | null;
  social: Record<SocialScore, number | null>;
  remainingXp: number;
  spentXp: number | null;
  traits: Parameters<typeof getAttributeRankCost>[2];
  training: {
    attributes: (Rank & { attribute: Attribute })[];
    skills: TrainedSkill[];
    unresolvedSkills: { name: string; rank: number; emphases: string[] }[];
    catalog: DraftSkill[];
  } | null;
};

const emptyRank: Rank = { rank: 0, minimum: 0, legacyRank: 0, debits: [] };

function planRank(previous: Rank, rank: number, costFor: (rank: number) => number) {
  const purchases = [];
  for (let toRank = previous.rank + 1; toRank <= rank; toRank++)
    purchases.push({ fromRank: toRank - 1, toRank, cost: costFor(toRank) });
  const drops = Math.max(0, previous.rank - rank);
  const refunds = previous.debits.slice(0, drops);
  return {
    purchases,
    refunds,
    correction: drops > refunds.length ? previous.legacyRank - (drops - refunds.length) : null,
  };
}

function emphasisKey(name: string) {
  return name.normalize("NFC").toLocaleLowerCase("fr");
}

export function previewSheetDraft(base: SheetDraftBase, draft: SheetDraft) {
  const social = { ...base.social, ...draft.social };
  const training = base.training;
  if (
    !training &&
    (Object.keys(draft.attributes).length ||
      Object.keys(draft.skills).length ||
      draft.emphases.length)
  )
    return { error: "Les rangs de cette fiche sont indisponibles." } as const;

  const attributeEdits = [];
  const skillEdits = [];
  const emphases = [];
  const attributes: Partial<Record<Attribute, number>> = {};
  const skills = new Map<string, TrainedSkill>();
  for (const skill of training?.catalog ?? [])
    skills.set(skill.id, { ...skill, ...emptyRank, schoolSkill: false, selectedEmphases: [] });
  for (const skill of training?.skills ?? []) skills.set(skill.id, { ...skill });

  for (const previous of training?.attributes ?? []) {
    const { attribute } = previous;
    const rank = draft.attributes[attribute] ?? previous.rank;
    if (rank < previous.minimum)
      return { error: "Le rang minimum accordé au personnage est atteint." } as const;
    attributes[attribute] = rank;
    if (rank !== previous.rank)
      attributeEdits.push({
        attribute,
        rank,
        ...planRank(previous, rank, (r) => getAttributeRankCost(attribute, r, base.traits)),
      });
  }

  const obtuse = base.traits.some(({ trait }) => trait.slug === "obtuse");
  for (const [id, rank] of Object.entries(draft.skills)) {
    const skill = skills.get(id);
    if (!skill) return { error: "Cette compétence est indisponible." } as const;
    if (rank < skill.minimum)
      return { error: "Le rang minimum accordé au personnage est atteint." } as const;
    if (rank < skill.rank && skill.selectedEmphases.length > getSkillEmphasisLimit(rank))
      return {
        error: "Ce rang ne permet pas de conserver toutes les spécialisations acquises.",
      } as const;
    if (rank !== skill.rank)
      skillEdits.push({
        id,
        name: skill.name,
        rank,
        ...planRank(skill, rank, (r) => getSkillRankCost(skill, r, obtuse)),
      });
    skills.set(id, { ...skill, rank });
  }

  for (const { skillId, choice } of draft.emphases) {
    const skill = skills.get(skillId);
    if (!skill || skill.rank === 0)
      return { error: "Achetez d’abord le premier rang de cette compétence." } as const;
    if (skill.selectedEmphases.length >= getSkillEmphasisLimit(skill.rank))
      return { error: "Ce rang de compétence ne permet pas une spécialisation de plus." } as const;
    const listed = "id" in choice ? skill.emphases.find(({ id }) => id === choice.id) : undefined;
    const custom = "name" in choice && skill.emphasisMode === "OPEN" ? choice.name : undefined;
    const name = listed?.name ?? custom;
    if (!name) return { error: "Choisissez une spécialisation disponible." } as const;
    if (
      skill.selectedEmphases.some((value) => emphasisKey(value) === emphasisKey(name)) ||
      (custom && skill.emphases.some((value) => emphasisKey(value.name) === emphasisKey(custom)))
    )
      return {
        error:
          "Cette spécialisation existe déjà. Sélectionnez-la dans la liste si elle est disponible.",
      } as const;
    skills.set(skillId, { ...skill, selectedEmphases: [...skill.selectedEmphases, name] });
    emphases.push({
      skillId,
      name,
      skillName: skill.name,
      emphasisId: listed?.id,
      customName: custom,
    });
  }

  const rankEdits = [...attributeEdits, ...skillEdits];
  const spent = rankEdits.reduce(
    (total, { purchases, refunds }) =>
      total +
      purchases.reduce((sum, step) => sum + step.cost, 0) -
      refunds.reduce((sum, step) => sum + step.amount, 0),
    emphases.length * skillEmphasisRule.experienceCost,
  );
  const remainingXp = base.remainingXp + draft.xp - spent;
  const spentXp = base.spentXp === null ? null : base.spentXp + spent;
  const correction = rankEdits.some(({ correction }) => correction !== null);
  const name = draft.name?.trim();
  const nameChange = name !== undefined && name !== (base.name ?? "") ? name : undefined;
  const dirty =
    nameChange !== undefined ||
    draft.xp !== 0 ||
    socialScoreSchema.options.some((score) => social[score] !== base.social[score]) ||
    rankEdits.length > 0 ||
    emphases.length > 0;
  const rings = training ? getRings(attributes as Record<Attribute, number>) : undefined;
  const acquired = [...skills.values()].filter(({ rank }) => rank > 0);
  const insight =
    rings &&
    calculateInsight(rings, [
      ...acquired,
      ...(training?.unresolvedSkills ?? []).map(({ rank }) => ({ rank, masteries: [] })),
    ]);
  return {
    nameChange,
    social,
    attributes,
    rings,
    acquired,
    insight,
    remainingXp,
    spentXp,
    dirty,
    correction,
    attributeEdits,
    skillEdits,
    emphases,
  };
}

export type SheetPreview = Exclude<ReturnType<typeof previewSheetDraft>, { error: string }>;
