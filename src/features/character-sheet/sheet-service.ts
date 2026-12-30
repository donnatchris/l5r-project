import { randomUUID } from "node:crypto";
import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { readCharacter } from "@/features/character-builder/character-service";
import { rankCorrectionsSchema } from "@/rules-engine/progression/sheet-training";
import { skillMasteryEffectsSchema } from "@/rules-engine/creation/skill-schemas";
import { skillEmphasisRule } from "@/rules-engine/creation/skill-rules";
import {
  previewSheetDraft,
  type DraftSkill,
  type SheetDraftBase,
  type Step,
} from "@/rules-engine/progression/sheet-draft";
import {
  currentTraining,
  draftSkillFields,
  refreshSchoolTransition,
  schoolDecreaseIssue,
} from "@/features/character-progression/school-service";

import type { SaveSheetRequest, SheetEditResult } from "./schemas";

class SheetEditError extends Error {}

const correctionSnapshotSchema = z.looseObject({
  rankCorrections: rankCorrectionsSchema.optional(),
});
const changedMessage = "La fiche enregistrée a changé. Votre brouillon est toujours ouvert.";

type Character = NonNullable<Awaited<ReturnType<typeof readCharacter>>>;

export async function sheetSkillOptions(
  db: Prisma.TransactionClient = prisma,
): Promise<DraftSkill[]> {
  const skills = await db.skill.findMany({
    where: { supersededById: null, sourcebook: { isCore: true } },
    select: draftSkillFields,
    orderBy: { name: "asc" },
  });
  return skills.map((skill) => ({
    ...skill,
    masteries: skill.masteries.map(({ effects, ...mastery }) => ({
      ...mastery,
      effects: skillMasteryEffectsSchema.nullable().safeParse(effects).data ?? undefined,
    })),
  }));
}

export function sheetDraftBase(
  character: Pick<
    Character,
    | "name"
    | "honor"
    | "glory"
    | "status"
    | "remainingXp"
    | "spentXp"
    | "draftTraining"
    | "rankPricingTraits"
  >,
  catalog: DraftSkill[],
): SheetDraftBase {
  function tenths(score: Character["honor"]) {
    return score === null ? null : Math.round(score.toNumber() * 10);
  }
  return {
    name: character.name,
    social: {
      honor: tenths(character.honor),
      glory: tenths(character.glory),
      status: tenths(character.status),
    },
    remainingXp: character.remainingXp,
    spentXp: character.spentXp,
    traits: character.rankPricingTraits,
    training: character.draftTraining ? { ...character.draftTraining, catalog } : null,
  };
}

export async function saveSheet(
  ownerId: string,
  characterId: string,
  { revision, draft }: SaveSheetRequest,
): Promise<SheetEditResult> {
  const previousRevision = new Date(revision);
  const updatedAt = new Date(Math.max(Date.now(), previousRevision.getTime() + 1));
  try {
    return await prisma.$transaction(async (tx) => {
      // The version check and row lock precede all reads used to apply the draft.
      const locked = await tx.character.updateMany({
        where: {
          id: characterId,
          ownerId,
          finalizedAt: { not: null },
          updatedAt: previousRevision,
        },
        data: { updatedAt },
      });
      if (!locked.count) return { error: changedMessage };

      const character = await readCharacter(ownerId, characterId, tx);
      if (!character) throw new SheetEditError("Cette fiche est indisponible.");
      const catalog = Object.keys(draft.skills).length ? await sheetSkillOptions(tx) : [];
      const base = sheetDraftBase(character, catalog);
      const plan = previewSheetDraft(base, draft);
      if (plan.error !== undefined) throw new SheetEditError(plan.error);
      if (!plan.dirty) throw new SheetEditError("Aucune modification à enregistrer.");

      const snapshotRow = await tx.characterRulesSnapshot.findUnique({
        where: { characterId },
        select: { data: true },
      });
      let snapshot = snapshotRow?.data;
      const snapshotCorrections = correctionSnapshotSchema.safeParse(snapshot);
      if (plan.correction && !snapshotCorrections.success)
        throw new SheetEditError("Les données nécessaires à cette correction sont indisponibles.");

      const correctedAttributes = { ...snapshotCorrections.data?.rankCorrections?.attributes };
      const correctedSkills = { ...snapshotCorrections.data?.rankCorrections?.skills };
      const ledger: Prisma.CharacterExperienceEntryCreateManyInput[] = [];
      const attributes: Prisma.CharacterAttributePurchaseCreateManyInput[] = [];
      const skills: Prisma.CharacterSkillPurchaseCreateManyInput[] = [];

      function purchase(cost: number, reason: string) {
        const id = randomUUID();
        ledger.push({
          id,
          characterId,
          phase: "CAMPAIGN",
          kind: "PURCHASE",
          amount: -cost,
          reason,
          recordedAt: updatedAt,
        });
        return id;
      }
      function recordRefunds(refunds: { id: string; amount: number }[], name: string) {
        for (const { id, amount } of refunds)
          ledger.push({
            characterId,
            phase: "CAMPAIGN",
            kind: "REFUND",
            amount,
            reason: `Remboursement · ${name}`,
            reversesId: id,
            recordedAt: updatedAt,
          });
      }

      if (draft.xp)
        ledger.push({
          characterId,
          phase: "CAMPAIGN",
          kind: "ADJUSTMENT",
          amount: draft.xp,
          reason: "Ajustement manuel des XP",
          recordedAt: updatedAt,
        });
      for (const { attribute, purchases, refunds, correction } of plan.attributeEdits) {
        for (const { fromRank, toRank, cost } of purchases)
          attributes.push({
            characterId,
            attribute,
            fromRank,
            toRank,
            experienceEntryId: purchase(cost, attribute),
          });
        recordRefunds(refunds, attribute);
        if (correction !== null) correctedAttributes[attribute] = correction;
      }
      for (const { id, name, purchases, refunds, correction } of plan.skillEdits) {
        for (const { fromRank, toRank, cost } of purchases)
          skills.push({
            characterId,
            skillId: id,
            fromRank,
            toRank,
            experienceEntryId: purchase(cost, name),
          });
        recordRefunds(refunds, name);
        if (correction !== null) correctedSkills[id] = correction;
      }
      const emphases: Prisma.CharacterSkillEmphasisCreateManyInput[] = plan.emphases.map(
        (entry) => ({
          characterId,
          skillId: entry.skillId,
          emphasisId: entry.emphasisId,
          customName: entry.customName,
          experienceEntryId: purchase(
            skillEmphasisRule.experienceCost,
            `${entry.skillName} · ${entry.name}`,
          ),
        }),
      );

      if (ledger.length) await tx.characterExperienceEntry.createMany({ data: ledger });
      const neededSkills = new Set([...skills, ...emphases].map(({ skillId }) => skillId));
      if (neededSkills.size)
        await tx.characterSkill.createMany({
          data: [...neededSkills].map((skillId) => ({ characterId, skillId })),
          skipDuplicates: true,
        });
      if (attributes.length) await tx.characterAttributePurchase.createMany({ data: attributes });
      if (skills.length) await tx.characterSkillPurchase.createMany({ data: skills });
      if (emphases.length) await tx.characterSkillEmphasis.createMany({ data: emphases });
      if (plan.correction) {
        const data = {
          ...(snapshot as Prisma.JsonObject),
          rankCorrections: { attributes: correctedAttributes, skills: correctedSkills },
        };
        await tx.characterRulesSnapshot.update({ where: { characterId }, data: { data } });
        snapshot = data;
      }

      if (plan.nameChange !== undefined || Object.keys(draft.social).length) {
        const data: Prisma.CharacterUpdateInput = { updatedAt };
        if (plan.nameChange !== undefined) data.name = plan.nameChange;
        for (const score of ["honor", "glory", "status"] as const) {
          const value = draft.social[score];
          if (value !== undefined) data[score] = (value / 10).toFixed(1);
        }
        await tx.character.update({ where: { id: characterId }, data });
      }

      if (plan.attributeEdits.length || plan.skillEdits.length) {
        const revised = await currentTraining(tx, characterId, snapshot);
        if (!revised) throw new SheetEditError("Les nouveaux rangs n’ont pas pu être vérifiés.");
        if (
          [...plan.attributeEdits, ...plan.skillEdits].some(
            ({ refunds, correction }) => refunds.length || correction !== null,
          )
        ) {
          const issue = await schoolDecreaseIssue(tx, characterId, revised);
          if (issue) throw new SheetEditError(issue);
        }
        await refreshSchoolTransition(tx, characterId, snapshot);
      }
      return plan.correction
        ? { notice: "Ancien rang corrigé. Ajustez le solde d’XP si nécessaire." }
        : {};
    });
  } catch (error) {
    if (error instanceof SheetEditError) return { error: error.message };
    throw error;
  }
}

export async function changeVoidPoints(
  ownerId: string,
  characterId: string,
  delta: Step,
): Promise<SheetEditResult> {
  return prisma.$transaction(async (tx) => {
    const where = { id: characterId, ownerId, finalizedAt: { not: null } };
    const original = await tx.character.findFirst({ where, select: { updatedAt: true } });
    if (!original) return { error: "Cette fiche est indisponible." };

    // Serialize resource updates with sheet saves while leaving the draft revision unchanged.
    const locked = await tx.character.updateMany({
      where: { ...where, updatedAt: original.updatedAt },
      data: { updatedAt: original.updatedAt },
    });
    if (!locked.count) return { error: "La fiche vient de changer. Réessayez." };
    const latest = await tx.character.findFirstOrThrow({ where, select: { voidPoints: true } });
    const next = (latest.voidPoints ?? 0) + delta;
    if (next < 0 || next > 2147483647)
      return { error: "Ce nombre de points de Vide est indisponible." };

    await tx.character.update({
      where: { id: characterId },
      data: { voidPoints: next, updatedAt: original.updatedAt },
    });
    return {};
  });
}
