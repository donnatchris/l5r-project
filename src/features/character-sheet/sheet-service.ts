import { coreSourcebookId } from "@/rules-engine/sourcebooks";
import { validSourcebooks } from "@/lib/sourcebooks";
import { skillOption, skillOptionFields } from "../catalog/queries";
import {
  applySheetTraits,
  sheetTraitOptions,
} from "@/features/character-progression/trait-service";
import { planTattoos } from "@/rules-engine/tattoos";
import { freeCatalog } from "./free-catalog";
import {
  adjustWounds,
  defaultWoundMultiplier,
  getHealth,
  type HealthChange,
  woundMultiplierSchema,
} from "@/rules-engine/wounds";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import type { KataOption, SpellOption } from "@/rules-engine/creation/character-catalog";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  loadKihoCatalog,
  loadKataCatalog,
  loadSpellCatalog,
} from "@/features/character-builder/catalog-service";
import {
  addStartingSpellChoices,
  evaluateStartingSpellChoices,
} from "@/rules-engine/creation/character-rules";
import { finalSnapshotSchema, readCharacter } from "@/features/character-builder/character-service";
import { rankCorrectionsSchema } from "@/rules-engine/progression/sheet-training";
import { skillMasteryEffectsSchema } from "@/rules-engine/creation/skill-schemas";
import { skillEmphasisRule } from "@/rules-engine/creation/skill-rules";
import {
  canMarkSpellSlot,
  getNextSpellSlot,
  getSpellSlotCapacity,
  getSpellSlotReserves,
} from "@/rules-engine/spell-rules";
import {
  freeKindSchema,
  previewSheetDraft,
  socialScoreSchema,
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

import type {
  ChangeSpellSlotRequest,
  SaveSheetRequest,
  SheetEditResult,
  SpendSpellCastRequest,
} from "./schemas";

class SheetEditError extends Error {}

const correctionSnapshotSchema = z.looseObject({
  rankCorrections: rankCorrectionsSchema.optional(),
});
const changedMessage = "La fiche enregistrée a changé. Votre brouillon est toujours ouvert.";

type Character = NonNullable<Awaited<ReturnType<typeof readCharacter>>>;

export async function sheetSkillOptions(
  db: Prisma.TransactionClient = prisma,
  ids = [coreSourcebookId],
): Promise<DraftSkill[]> {
  const skills = await db.skill.findMany({
    where: { supersededById: null, sourcebookId: { in: ids } },
    select: {
      ...skillOptionFields,
      ...draftSkillFields,
      emphases: { ...draftSkillFields.emphases, where: { sourcebookId: { in: ids } } },
      masteries: {
        ...skillOptionFields.masteries,
        where: { sourcebookId: { in: ids } },
        select: { ...skillOptionFields.masteries.select, effects: true },
      },
    },
    orderBy: { name: "asc" },
  });
  return skills.map((skill) => ({
    ...skill,
    ...skillOption(skill),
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
    | "notes"
    | "questionAnswers"
    | "honor"
    | "glory"
    | "infamy"
    | "taint"
    | "status"
    | "remainingXp"
    | "spentXp"
    | "draftTraining"
    | "rankPricingTraits"
    | "tattooTraining"
    | "kihoTraining"
    | "kataTraining"
    | "rankSpellTraining"
    | "techniqueTraining"
  >,
  catalog: DraftSkill[],
  kataCatalog: KataOption[] = [],
  spellCatalog: SpellOption[] = [],
  kihoCatalog: Awaited<ReturnType<typeof loadKihoCatalog>> = [],
): SheetDraftBase {
  function tenths(score: Character["honor"]) {
    return score === null ? null : Math.round(score.toNumber() * 10);
  }
  return {
    name: character.name,
    notes: character.notes,
    questionAnswers: Object.fromEntries(
      character.questionAnswers.map(({ questionPosition, text }) => [questionPosition, text]),
    ),
    social: {
      honor: tenths(character.honor),
      glory: tenths(character.glory),
      infamy: tenths(character.infamy),
      taint: tenths(character.taint),
      status: tenths(character.status),
    },
    remainingXp: character.remainingXp,
    spentXp: character.spentXp,
    traits: character.rankPricingTraits,
    techniques: character.techniqueTraining,
    rankSpells: character.rankSpellTraining && {
      ...character.rankSpellTraining,
      catalog: spellCatalog,
    },
    tattoos: character.tattooTraining,
    kihos: { ...character.kihoTraining, catalog: kihoCatalog },
    katas: character.kataTraining && {
      access: character.kataTraining,
      prerequisites: character.kataTraining,
      catalog: kataCatalog.filter(({ id }) => !character.kataTraining?.knownIds.includes(id)),
    },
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
      if (draft.freeAdditions?.length && !character.allowFreeAdditions)
        throw new SheetEditError(
          "L’ajout libre est désactivé. Retirez les ajouts du brouillon ou réactivez l’option dans Configuration.",
        );
      const catalog = Object.keys(draft.skills).length
        ? await sheetSkillOptions(tx, character.allowedSourcebookIds)
        : [];
      const kataCatalog =
        draft.katas?.length && character.kataTraining
          ? await loadKataCatalog(tx, character.allowedSourcebookIds)
          : [];
      const spellCatalog =
        draft.rankSpells?.length || draft.startingSpells?.length
          ? await loadSpellCatalog(tx, character.allowedSourcebookIds)
          : [];
      const base = sheetDraftBase(
        character,
        catalog,
        kataCatalog,
        spellCatalog,
        draft.kihos?.length ? await loadKihoCatalog(tx, character.allowedSourcebookIds) : [],
      );
      const campaign = draft.acquisitions?.length
        ? await sheetTraitOptions(ownerId, characterId, tx)
        : undefined;
      const plan = previewSheetDraft({ ...base, campaign }, draft);
      if (plan.error !== undefined) throw new SheetEditError(plan.error);
      if (draft.techniques?.remove.some((rank) => rank > (character.summary?.insightRank ?? 1)))
        throw new SheetEditError(
          "Cette technique ne correspond pas à un rang perdu dans cette modification.",
        );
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

      const kihos = plan.kihos.added.map(({ kiho, cost, ...grant }) => ({
        ...grant,
        characterId,
        kihoId: kiho.id,
        experienceEntryId: cost ? purchase(cost, kiho.name) : undefined,
      }));
      const katas = plan.katas.map(({ id, name, masteryLevel }) => ({
        characterId,
        kataId: id,
        experienceEntryId: purchase(masteryLevel, name),
      }));
      if (ledger.length) await tx.characterExperienceEntry.createMany({ data: ledger });
      const neededSkills = new Set([...skills, ...emphases].map(({ skillId }) => skillId));
      if (neededSkills.size)
        await tx.characterSkill.createMany({
          data: [...neededSkills].map((skillId) => ({ characterId, skillId })),
          skipDuplicates: true,
        });
      if (draft.removeTattoos?.length) {
        const previous = planTattoos(base.tattoos, character.summary?.insightRank ?? 1);
        if (
          draft.removeTattoos.some(
            (id) =>
              !previous.acquired.some(
                (t) => t.tattooId === id && t.schoolRank && t.schoolRank <= previous.rank,
              ),
          )
        )
          throw new SheetEditError("Rang de tatouage non perdu.");
        await tx.characterTattoo.deleteMany({
          where: { characterId, origin: "SCHOOL", tattooId: { in: draft.removeTattoos } },
        });
      }
      for (const { tattooId, ...data } of plan.tattooUpdates)
        await tx.characterTattoo.update({
          where: { characterId_tattooId: { characterId, tattooId } },
          data,
        });
      if (plan.tattoos.added.length)
        await tx.characterTattoo.createMany({
          data: plan.tattoos.added.map(({ id, schoolRank }) => ({
            characterId,
            tattooId: id,
            schoolRank,
            origin: "SCHOOL",
          })),
        });
      if (kihos.length) await tx.characterKiho.createMany({ data: kihos });
      if (katas.length) await tx.characterKata.createMany({ data: katas });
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

      if (
        draft.techniques?.add.length ||
        draft.techniques?.remove.length ||
        (base.tattoos?.steps.length && plan.insight?.insightRank !== character.summary?.insightRank)
      ) {
        const saved = finalSnapshotSchema.safeParse(snapshot);
        if (!saved.success)
          throw new SheetEditError("Les techniques de cette fiche sont indisponibles.");
        saved.data.learnedTechniques = plan.techniques.learned;
        await tx.characterRulesSnapshot.update({
          where: { characterId },
          data: { data: saved.data },
        });
        snapshot = saved.data;
      }

      if (draft.rankSpells?.length) {
        const saved = finalSnapshotSchema.safeParse(snapshot);
        if (!saved.success)
          throw new SheetEditError("Les sorts de cette fiche sont indisponibles.");
        const data = saved.data;
        data.rankSpells = [...(data.rankSpells ?? []), ...draft.rankSpells];
        const learned = plan.rankSpells.added;
        data.summary.spells.push(...learned.map((s) => s.name));
        data.sources.push(...learned.map(({ name, source }) => ({ name, ...source })));
        await tx.characterSpell.createMany({
          data: learned.map(({ id }) => ({ characterId, spellId: id })),
        });
        await tx.characterRulesSnapshot.update({ where: { characterId }, data: { data } });
        snapshot = data;
      }

      if (draft.startingSpells?.length) {
        const starting = character.startingSpells;
        const finalSnapshot = finalSnapshotSchema.safeParse(snapshot);
        if (!starting || !finalSnapshot.success)
          throw new SheetEditError("Les choix de sorts de départ sont indisponibles.");
        const choices = addStartingSpellChoices(starting.choices, draft.startingSpells);
        if (!choices)
          throw new SheetEditError("Les sorts d’un groupe doivent partager le même élément.");
        const spells = spellCatalog;
        const result = evaluateStartingSpellChoices(
          { school: starting.school, spells },
          { affinity: starting.affinity, spells: choices },
          starting.traitSlugs,
          character.honor?.toNumber() ?? null,
          true,
        );
        if (result.issues.length) throw new SheetEditError(result.issues[0]);
        const newSlugs = new Set(draft.startingSpells.map(({ slug }) => slug));
        const learned = result.spells.filter(({ slug }) => newSlugs.has(slug));
        if (
          learned.length !== draft.startingSpells.length ||
          character.spells.some(({ slug }) => newSlugs.has(slug))
        )
          throw new SheetEditError("Un sort sélectionné est déjà connu ou indisponible.");
        await tx.characterSpell.createMany({
          data: learned.map(({ id }) => ({ characterId, spellId: id })),
        });
        const data = finalSnapshot.data;
        data.draft.choices.spells = choices;
        data.summary.spells.push(...learned.map(({ name }) => name));
        data.sources.push(...learned.map(({ name, source }) => ({ name, ...source })));
        await tx.characterRulesSnapshot.update({ where: { characterId }, data: { data } });
        snapshot = data;
      }

      if (draft.freeAdditions?.length) {
        const saved = finalSnapshotSchema.safeParse(snapshot);
        if (!saved.success)
          throw new SheetEditError("Les ajouts libres sont indisponibles sur cette fiche.");
        const data = saved.data;
        const known = {
          technique: [
            ...character.startingTechniqueIds,
            ...plan.techniques.learned.map((t) => t.id),
          ],
          spell: [
            ...character.spells.map((s) => s.slug),
            ...plan.rankSpells.added.map((s) => s.slug),
            ...(draft.startingSpells ?? []).map((s) => s.slug),
          ],
          tattoo: [
            ...character.tattooTraining.known.map((t) => t.tattooId),
            ...plan.tattoos.added.map((t) => t.id),
          ],
          kiho: [...character.kihos.map((k) => k.id), ...kihos.map((k) => k.kihoId)],
          kata: [...character.kataIds, ...katas.map((k) => k.kataId)],
        };
        for (const kind of freeKindSchema.options) {
          const requested = draft.freeAdditions.filter((item) => item.kind === kind);
          if (!requested.length) continue;
          const rows = await freeCatalog(
            tx,
            kind,
            requested.map((item) => item.id),
          );
          const unavailable = "Un ajout libre est déjà acquis ou indisponible.";
          if (rows.length !== requested.length) throw new SheetEditError(unavailable);
          const start = ledger.length;
          const purchases = rows.map((row) => {
            const item = requested.find((entry) => entry.id === row.id && entry.slug === row.slug);
            if (!item || known[kind].includes(kind === "spell" ? row.slug : row.id))
              throw new SheetEditError(unavailable);
            return { id: row.id, experienceEntryId: purchase(item.cost, row.name) };
          });
          await tx.characterExperienceEntry.createMany({ data: ledger.slice(start) });
          data.sources.push(...rows.map(({ name, source }) => ({ name, ...source })));
          if (kind === "technique") {
            data.freeTechniqueIds = [
              ...(data.freeTechniqueIds ?? []),
              ...rows.map((row) => row.id),
            ];
          } else if (kind === "spell") {
            data.summary.spells.push(...rows.map((row) => row.name));
            await tx.characterSpell.createMany({
              data: purchases.map(({ id, experienceEntryId }) => ({
                characterId,
                spellId: id,
                experienceEntryId,
              })),
            });
          } else if (kind === "tattoo") {
            await tx.characterTattoo.createMany({
              data: purchases.map(({ id, experienceEntryId }) => ({
                characterId,
                tattooId: id,
                experienceEntryId,
                origin: "FREE",
              })),
            });
          } else if (kind === "kiho") {
            await tx.characterKiho.createMany({
              data: purchases.map(({ id, experienceEntryId }) => ({
                characterId,
                kihoId: id,
                origin: "FREE",
                experienceEntryId,
              })),
            });
          } else {
            await tx.characterKata.createMany({
              data: purchases.map(({ id, experienceEntryId }) => ({
                characterId,
                kataId: id,
                experienceEntryId,
              })),
            });
          }
        }
        await tx.characterRulesSnapshot.update({ where: { characterId }, data: { data } });
        snapshot = data;
      }

      for (const { position: questionPosition, text } of plan.answerChanges) {
        const key = { characterId, questionPosition };
        if (text) {
          await tx.characterQuestionAnswer.upsert({
            where: { characterId_questionPosition: key },
            create: { ...key, text },
            update: { text },
          });
        } else {
          await tx.characterQuestionAnswer.deleteMany({ where: key });
        }
      }

      if (
        plan.nameChange !== undefined ||
        plan.notesChange !== undefined ||
        Object.keys(draft.social).length
      ) {
        const data: Prisma.CharacterUpdateInput = { updatedAt };
        if (plan.nameChange !== undefined) data.name = plan.nameChange;
        if (plan.notesChange !== undefined) data.notes = plan.notesChange || null;
        for (const score of socialScoreSchema.options) {
          const value = draft.social[score];
          if (value !== undefined) data[score] = (value / 10).toFixed(1);
        }
        await tx.character.update({ where: { id: characterId }, data });
      }

      if (plan.attributeEdits.length || plan.skillEdits.length) {
        const revised = await currentTraining(tx, characterId, snapshot);
        if (!revised) throw new SheetEditError("Les nouveaux rangs n’ont pas pu être vérifiés.");
        if (
          (draft.kihos?.length ||
            draft.tattoos?.length ||
            draft.removeTattoos?.length ||
            draft.rankSpells?.length ||
            draft.techniques?.add.length ||
            draft.techniques?.remove.length) &&
          revised.insightRank !== plan.insight?.insightRank
        )
          throw new SheetEditError(
            "Le rang recalculé ne correspond pas aux choix de tatouages, de kiho, de sorts ou de techniques.",
          );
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
      if (campaign) {
        const issues = await applySheetTraits(
          tx,
          ownerId,
          characterId,
          campaign,
          plan.campaign.entries,
        );
        if (issues.length) throw new SheetEditError(issues.join(" "));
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

async function lockSheetResources(
  tx: Prisma.TransactionClient,
  ownerId: string,
  characterId: string,
) {
  if (typeof characterId !== "string" || !characterId) return { error: "Fiche invalide." } as const;
  const where = { id: characterId, ownerId, finalizedAt: { not: null } };
  const original = await tx.character.findFirst({ where, select: { updatedAt: true } });
  if (!original) return { error: "Cette fiche est indisponible." } as const;

  // Serialize resource updates with sheet saves while leaving the draft revision unchanged.
  const locked = await tx.character.updateMany({
    where: { ...where, updatedAt: original.updatedAt },
    data: { updatedAt: original.updatedAt },
  });
  if (!locked.count) return { error: "La fiche vient de changer. Réessayez." } as const;
  return { where, updatedAt: original.updatedAt };
}

export async function setCurrency(
  ownerId: string,
  characterId: string,
  { name, amount }: import("./schemas").CurrencyChange,
): Promise<SheetEditResult> {
  return prisma.$transaction(async (tx) => {
    const lock = await lockSheetResources(tx, ownerId, characterId);
    if (lock.error) return { error: lock.error };
    await tx.characterResource.upsert({
      where: { characterId_name: { characterId, name } },
      create: { characterId, name, amount },
      update: { amount },
    });
    return {};
  });
}

export async function setCurrentInitiative(
  ownerId: string,
  characterId: string,
  currentInitiative: number | null,
): Promise<SheetEditResult> {
  return prisma.$transaction(async (tx) => {
    const lock = await lockSheetResources(tx, ownerId, characterId);
    if (lock.error) return { error: lock.error };
    await tx.character.update({
      where: { id: characterId },
      data: { currentInitiative, updatedAt: lock.updatedAt },
    });
    return {};
  });
}

export async function changeVoidPoints(
  ownerId: string,
  characterId: string,
  delta: Step,
): Promise<SheetEditResult> {
  return prisma.$transaction(async (tx) => {
    const lock = await lockSheetResources(tx, ownerId, characterId);
    if (lock.error) return { error: lock.error };
    const latest = await tx.character.findFirstOrThrow({
      where: lock.where,
      select: { voidPoints: true },
    });
    const next = (latest.voidPoints ?? 0) + delta;
    if (next < 0 || next > 2147483647)
      return { error: "Ce nombre de points de Vide est indisponible." };

    await tx.character.update({
      where: { id: characterId },
      data: { voidPoints: next, updatedAt: lock.updatedAt },
    });
    return {};
  });
}

export async function changeSpellSlot(
  ownerId: string,
  characterId: string,
  request: ChangeSpellSlotRequest,
): Promise<SheetEditResult> {
  return prisma.$transaction(async (tx) => {
    const lock = await lockSheetResources(tx, ownerId, characterId);
    if (lock.error) return { error: lock.error };

    if (request === "reset") {
      await tx.characterSpellSlotUse.deleteMany({ where: { characterId } });
      return {};
    }
    const { ring, position, used } = request;
    const slot = { characterId, ring, position };
    if (!used) {
      await tx.characterSpellSlotUse.deleteMany({ where: slot });
      return {};
    }

    const character = await readCharacter(ownerId, characterId, tx);
    if (!character?.canUseSpellSlots)
      return { error: "Cette fiche n’a pas d’emplacements de sorts." };
    const usedSlots = character.spellSlotUses.filter((entry) => entry.ring === ring);
    if (usedSlots.some((entry) => entry.position === position)) return {};

    const capacity = getSpellSlotCapacity(character.summary?.rings[ring]);
    if (!canMarkSpellSlot(capacity, position, usedSlots.length)) {
      return { error: "Cet emplacement de sort est indisponible." };
    }
    await tx.characterSpellSlotUse.create({ data: slot });
    return {};
  });
}

export async function spendSpellCast(
  ownerId: string,
  characterId: string,
  request: SpendSpellCastRequest,
): Promise<SheetEditResult> {
  return prisma.$transaction((tx) => applySpellCast(tx, ownerId, characterId, request));
}

export async function applySpellCast(
  tx: Prisma.TransactionClient,
  ownerId: string,
  characterId: string,
  { spellId, element, slotRing, useVoid }: SpendSpellCastRequest,
): Promise<SheetEditResult> {
  if (!getSpellSlotReserves(element).includes(slotRing)) {
    return { error: "Cette réserve ne peut pas servir à lancer ce sort." };
  }

  const lock = await lockSheetResources(tx, ownerId, characterId);
  if (lock.error) return { error: lock.error };
  const character = await readCharacter(ownerId, characterId, tx);
  if (
    !character?.canUseSpellSlots ||
    !character.spells.some(({ id, rings }) => id === spellId && rings.includes(element))
  ) {
    return { error: "Ce sort est indisponible pour cet élément." };
  }
  const capacity = getSpellSlotCapacity(character.summary?.rings[slotRing]);
  const usedPositions = character.spellSlotUses
    .filter(({ ring }) => ring === slotRing)
    .map(({ position }) => position);
  const position = getNextSpellSlot(capacity, usedPositions);
  if (position === null) return { error: "Cette réserve n’a plus d’emplacement disponible." };
  if (useVoid && (character.voidPoints ?? 0) < 1) {
    return { error: "Il ne reste aucun point de Vide pour améliorer ce jet." };
  }
  await tx.characterSpellSlotUse.create({ data: { characterId, ring: slotRing, position } });
  if (useVoid) {
    await tx.character.update({
      where: { id: characterId },
      data: { voidPoints: { decrement: 1 }, updatedAt: lock.updatedAt },
    });
  }
  return {};
}

export async function changeHealth(
  ownerId: string,
  characterId: string,
  request: HealthChange,
): Promise<SheetEditResult> {
  return prisma.$transaction(async (tx) => {
    const lock = await lockSheetResources(tx, ownerId, characterId);
    if (lock.error) return { error: lock.error };
    const result: SheetEditResult = {};
    const data: Prisma.CharacterUpdateInput = { updatedAt: lock.updatedAt };
    if ("woundMultiplier" in request) {
      if (request.allowedSourcebookIds) {
        if (!(await validSourcebooks(tx, request.allowedSourcebookIds)))
          return { error: "Vérifiez les sources autorisées." };
        data.allowedSourcebookIds = request.allowedSourcebookIds;
      }
      data.woundMultiplier = request.woundMultiplier;
      if (request.allowOptionalKihos !== undefined)
        data.allowOptionalKihos = request.allowOptionalKihos;
      if (request.allowFreeAdditions !== undefined)
        data.allowFreeAdditions = request.allowFreeAdditions;
    }
    const character = await readCharacter(ownerId, characterId, tx);
    const earth = character?.summary?.rings.EARTH;
    if (character && earth) {
      const override =
        "woundMultiplier" in request ? request.woundMultiplier : character.woundMultiplier;
      const multiplier = woundMultiplierSchema.parse(
        override ?? character.campaign?.woundMultiplier ?? defaultWoundMultiplier,
      );
      const { maxWounds } = getHealth(earth, multiplier, character.wounds, character.traitSlugs);
      const { lost, healed } = "lost" in request ? request : { lost: 0, healed: 0 };
      data.wounds = adjustWounds(character.wounds, lost, healed, maxWounds);
      if ("lost" in request) {
        const delta = Math.min(character.wounds, maxWounds) - data.wounds;
        const count = Math.abs(delta);
        const verb = delta > 0 ? "récupéré" : "perdu";
        result.notice =
          delta === 0 ? "Aucune variation de PV." : `${count} PV ${verb}${count > 1 ? "s" : ""}.`;
      }
    } else if ("lost" in request) {
      return { error: "Impossible de déterminer les PV maximum de cette fiche." };
    }
    await tx.character.update({ where: { id: characterId }, data });
    return result;
  });
}
