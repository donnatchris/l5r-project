import {
  planCampaignTraits,
  traitAcquisitionSchema,
  type CampaignOptions,
} from "./trait-acquisition";
import {
  planTattoos,
  tattooChoiceSchema,
  tattooActionSchema,
  trackTattoo,
  type TattooTraining,
} from "@/rules-engine/tattoos";
import { planKihos, kihoChoiceSchema, type KihoTraining } from "../kihos";
import { z } from "zod";

import {
  Attribute,
  Ring,
  type SkillCategory,
  type SkillGroup,
  type SkillEmphasisMode,
} from "@/generated/prisma/enums";
import { eligibleKatasFor, getAttributeRankCost, getRings } from "../creation/character-rules";
import type { KataOption, Source } from "../creation/character-catalog";
import { characterNotesMaxLength } from "../creation/character-schema";
import {
  getSkillEmphasisLimit,
  getSkillRankCost,
  skillEmphasisRule,
} from "../creation/skill-rules";
import { planTechniques, techniqueEditsSchema, type TechniqueTraining } from "./techniques";
import { planRankSpells, rankSpellSchema, type RankSpellTraining } from "./rank-spells";
import { calculateInsight } from "./school-transition";

const key = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/);
export const socialScoreSchema = z.enum(["honor", "taint", "glory", "infamy", "status"]);
export const stepSchema = z.union([z.literal(-1), z.literal(1)]);

const emphasisChoiceSchema = z.union([
  z.strictObject({ id: key }),
  z.strictObject({ name: z.string().trim().min(1).max(100) }),
]);

const questionAnswerMaxLength = 1200;
const legacyAnswerMaxLength = 4000;

export function questionAnswerLimit(savedAnswer?: string) {
  return Math.max(questionAnswerMaxLength, savedAnswer?.length ?? 0);
}

export const freeKindSchema = z.enum(["spell", "kata", "technique", "kiho", "tattoo"]);
export type FreeKind = z.infer<typeof freeKindSchema>;
// Editable suggestions for manual purchases, independent of normal progression.
export function suggestedFreeCost(item: { rank: number | null } | { masteryLevel: number }) {
  return Math.max(1, "rank" in item ? (item.rank ?? 1) : item.masteryLevel);
}

export const freeCostSchema = z.int32().nonnegative();
const freeAdditionSchema = z.strictObject({
  kind: freeKindSchema,
  cost: freeCostSchema,
  id: key,
  slug: key,
  name: z.string().min(1).max(500),
});
export type FreeAddition = z.infer<typeof freeAdditionSchema>;

export const sheetDraftSchema = z.strictObject({
  name: z.string().max(100).optional(),
  notes: z.string().max(characterNotesMaxLength).optional(),
  questionAnswers: z
    .record(z.string().regex(/^(?:[1-9]|1[0-9]|20)$/), z.string().max(legacyAnswerMaxLength))
    .optional(),
  xp: z.int().min(-2147483648).max(2147483647),
  social: z.partialRecord(socialScoreSchema, z.int().min(0).max(100)),
  attributes: z.partialRecord(z.enum(Attribute), z.int().min(2).max(10)),
  skills: z.record(key, z.int().min(0).max(10)),
  acquisitions: z.array(traitAcquisitionSchema).max(50).optional(),
  freeAdditions: z.array(freeAdditionSchema).max(150).optional(),
  tattoos: z.array(tattooChoiceSchema).max(6).optional(),
  removeTattoos: z.array(key).max(6).optional(),
  tattooAction: tattooActionSchema.optional(),
  kihos: z.array(kihoChoiceSchema).max(44).optional(),
  rankSpells: z.array(rankSpellSchema).max(150).optional(),
  techniques: techniqueEditsSchema.optional(),
  katas: z.array(key).max(50).optional(),
  startingSpells: z
    .array(
      z.strictObject({
        position: z.int().min(0).max(999),
        ring: z.enum(Ring),
        slug: key,
      }),
    )
    .max(150)
    .optional(),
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
  sourceRestricted?: boolean;
  description?: string;
  subtitle?: string;
  source?: Source;
  id: string;
  name: string;
  slug: string;
  category: SkillCategory | null;
  group?: SkillGroup | null;
  emphasisMode: SkillEmphasisMode;
  emphases: { id: string; name: string }[];
  masteries: Parameters<typeof calculateInsight>[1][number]["masteries"];
  usualAttributes: Attribute[];
};

type TrainedSkill = DraftSkill & Rank & { schoolSkill: boolean; selectedEmphases: string[] };

export type SheetDraftBase = {
  name: string | null;
  notes: string | null;
  questionAnswers?: Record<string, string>;
  social: Record<SocialScore, number | null>;
  remainingXp: number;
  spentXp: number | null;
  traits: Parameters<typeof getAttributeRankCost>[2];
  campaign?: CampaignOptions;
  tattoos?: TattooTraining;
  kihos?: KihoTraining;
  rankSpells?: RankSpellTraining;
  techniques?: TechniqueTraining;
  katas?: {
    access: Omit<Parameters<typeof eligibleKatasFor>[1], "rings">;
    prerequisites: Parameters<typeof eligibleKatasFor>[2];
    catalog: KataOption[];
  };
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
    if (!skill || skill.sourceRestricted)
      return { error: "Cette compétence est indisponible." } as const;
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
    if (skill?.sourceRestricted) return { error: "Cette compétence est indisponible." } as const;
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

  const rings = training ? getRings(attributes as Record<Attribute, number>) : undefined;
  const eligibleKatas =
    base.katas && rings
      ? eligibleKatasFor(
          base.katas.catalog,
          { ...base.katas.access, rings },
          {
            ...base.katas.prerequisites,
            honorRank: social.honor === null ? undefined : Math.floor(social.honor / 10),
          },
        )
      : [];
  const katas = eligibleKatas.filter(({ id }) => draft.katas?.includes(id));
  if (katas.length !== (draft.katas?.length ?? 0))
    return {
      error: "Les prérequis d’un kata sélectionné ne sont pas remplis ou le kata est déjà acquis.",
    } as const;

  const free = draft.freeAdditions ?? [];
  const rankEdits = [...attributeEdits, ...skillEdits];
  const spent = rankEdits.reduce(
    (total, { purchases, refunds }) =>
      total +
      purchases.reduce((sum, step) => sum + step.cost, 0) -
      refunds.reduce((sum, step) => sum + step.amount, 0),
    emphases.length * skillEmphasisRule.experienceCost +
      katas.reduce((cost, kata) => cost + kata.masteryLevel, 0) +
      free.reduce((total, item) => total + item.cost, 0),
  );
  const beforeKihos = base.remainingXp + draft.xp - spent;
  if (free.length && beforeKihos < 0)
    return { error: "XP insuffisants pour les ajouts libres." } as const;
  if (katas.length && beforeKihos < 0)
    return {
      error: "Le budget d’expérience est insuffisant pour les katas sélectionnés.",
    } as const;

  const correction = rankEdits.some(({ correction }) => correction !== null);
  const name = draft.name?.trim();
  const nameChange = name !== undefined && name !== (base.name ?? "") ? name : undefined;
  const notes = draft.notes?.trim();
  const notesChange = notes !== undefined && notes !== (base.notes ?? "") ? notes : undefined;
  const answerChanges = Object.entries(draft.questionAnswers ?? {})
    .map(([position, text]) => ({ position: Number(position), text: text.trim() ? text : "" }))
    .filter(({ position, text }) => text !== (base.questionAnswers?.[position] ?? ""));
  if (
    answerChanges.some(
      ({ position, text }) => text.length > questionAnswerLimit(base.questionAnswers?.[position]),
    )
  )
    return { error: "Raccourcissez la réponse à la question." } as const;

  const freeSpells = free.filter((item) => item.kind === "spell").map((item) => item.slug);
  if (
    new Set(free.map((item) => item.kind + ":" + item.id)).size !== free.length ||
    free.some((item) =>
      item.kind === "tattoo"
        ? draft.tattoos?.some((t) => t.id === item.id)
        : item.kind === "kiho"
          ? draft.kihos?.some((k) => k.id === item.id)
          : item.kind === "kata"
            ? draft.katas?.includes(item.id)
            : item.kind === "technique"
              ? draft.techniques?.add.some((t) => t.id === item.id)
              : draft.startingSpells?.some((s) => s.slug === item.slug),
    )
  ) {
    return { error: "Cet élément est déjà sélectionné." } as const;
  }
  const dirty =
    Boolean(draft.acquisitions?.length) ||
    free.length > 0 ||
    nameChange !== undefined ||
    notesChange !== undefined ||
    answerChanges.length > 0 ||
    draft.xp !== 0 ||
    Boolean(
      draft.tattoos?.length ||
      draft.removeTattoos?.length ||
      draft.tattooAction ||
      draft.kihos?.length ||
      draft.rankSpells?.length ||
      draft.startingSpells?.length ||
      draft.techniques?.add.length ||
      draft.techniques?.remove.length,
    ) ||
    socialScoreSchema.options.some((score) => social[score] !== base.social[score]) ||
    rankEdits.length > 0 ||
    emphases.length > 0 ||
    katas.length > 0;
  const acquired = [...skills.values()].filter(({ rank }) => rank > 0);
  const insight =
    rings &&
    calculateInsight(rings, [
      ...acquired,
      ...(training?.unresolvedSkills ?? []).map(({ rank }) => ({ rank, masteries: [] })),
    ]);
  const freeTechniques = new Set(
    free.filter((item) => item.kind === "technique").map((item) => item.id),
  );
  const trainingOptions =
    base.techniques && freeTechniques.size
      ? {
          ...base.techniques,
          catalog: base.techniques.catalog.filter((t) => !freeTechniques.has(t.id)),
        }
      : base.techniques;
  const techniques = planTechniques(trainingOptions, draft.techniques, {
    insightRank: insight?.insightRank ?? 1,
    earth: rings?.EARTH ?? 0,
    perception: attributes.PERCEPTION ?? 0,
    honor: social.honor,
    skills: acquired,
  });
  if (techniques.error !== undefined) return { error: techniques.error } as const;
  const tattoos = planTattoos(
    base.tattoos,
    insight?.insightRank ?? 1,
    draft.tattoos,
    free.filter((f) => f.kind === "tattoo").map((f) => f.id),
    draft.removeTattoos,
  );
  if (tattoos.error) return { error: tattoos.error } as const;
  const tattooUpdates = draft.tattooAction ? trackTattoo(tattoos, draft.tattooAction) : [];
  if (!tattooUpdates) return { error: "Cette utilisation est indisponible." } as const;
  const paths = techniques.learned.filter((t) => t.path).map((t) => t.insightRank);
  const kihos = planKihos(
    base.kihos,
    rings,
    insight?.insightRank ?? 1,
    draft.kihos,
    paths,
    free.filter((f) => f.kind === "kiho").map((f) => f.id),
  );
  if (kihos.error) return { error: kihos.error } as const;
  const afterKihos = beforeKihos - kihos.cost;
  if (kihos.cost && afterKihos < 0) return { error: "XP insuffisants pour ces kiho." } as const;
  const campaign = planCampaignTraits(base.campaign, draft.acquisitions ?? [], social, afterKihos);
  if (campaign.error !== undefined) return { error: campaign.error } as const;
  const remainingXp = afterKihos - campaign.cost;
  const spentXp = base.spentXp === null ? null : base.spentXp + spent + kihos.cost + campaign.cost;
  const rankSpells = planRankSpells(
    base.rankSpells,
    insight?.insightRank ?? 1,
    paths,
    draft.rankSpells ?? [],
    [...(draft.startingSpells?.map((s) => s.slug) ?? []), ...freeSpells],
    social.honor,
  );
  if (rankSpells.error !== undefined) return { error: rankSpells.error } as const;
  return {
    tattoos,
    tattooUpdates,
    campaign,
    kihos,
    rankSpells,
    techniques,
    nameChange,
    notesChange,
    answerChanges,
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
    katas,
    eligibleKatas,
  };
}

export type SheetPreview = Exclude<ReturnType<typeof previewSheetDraft>, { error: string }>;

// Inspect the new rank before validating technique choices against it. A draft
// purchase above the new rank must be undone, never recorded as a past grant.
export function prepareRankChange(base: SheetDraftBase, previous: SheetPreview, draft: SheetDraft) {
  const before = previous.insight?.insightRank;
  const proposed = previewSheetDraft(base, {
    ...draft,
    techniques: undefined,
    rankSpells: undefined,
    tattoos: undefined,
    removeTattoos: undefined,
    tattooAction: undefined,
  });
  const after = proposed.insight?.insightRank;
  const rank = proposed.tattoos?.rank ?? 0;
  const removeTattoos = draft.removeTattoos?.filter(
    (id) => (base.tattoos?.known.find((k) => k.tattooId === id)?.schoolRank ?? 0) > rank,
  );
  if (!before || !after || before === after) return { draft };
  const { add = [], remove = [] } = draft.techniques ?? {};
  if (after > before)
    return {
      draft: {
        ...draft,
        removeTattoos,
        techniques: { add, remove: remove.filter((rank) => rank > after) },
      },
    };
  const affected = previous.techniques.learned.filter(
    (t) => t.insightRank > after && t.insightRank <= before,
  );
  const saved = affected.filter((t) => base.techniques?.learned.some((k) => k.id === t.id));
  const remaining = add.filter((t) => t.insightRank <= after);
  const rankSpells = draft.rankSpells?.filter((s) => s.insightRank <= after);
  const lostTattoos = previous.tattoos.acquired.filter(
    (t) => t.schoolRank && t.schoolRank > rank && t.schoolRank <= previous.tattoos.rank,
  );
  const pendingTattoos = previous.tattoos.added.filter((t) => t.schoolRank > rank);
  const tattoos = draft.tattoos?.filter((t) => t.schoolRank <= rank);
  const keep = { ...draft, tattoos, rankSpells, techniques: { add: remaining, remove } };
  const drop = {
    ...keep,
    removeTattoos: [...(removeTattoos ?? []), ...lostTattoos.map((k) => k.tattooId)],
    techniques: { add: remaining, remove: [...remove, ...saved.map((t) => t.insightRank)] },
  };
  return {
    draft,
    loss: { before, after, affected, saved, keep, drop, lostTattoos, pendingTattoos },
  };
}
