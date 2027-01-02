import assert from "node:assert/strict";
import { test } from "node:test";
import { startingTattoos, togashiId } from "../tattoos";
import { frenchCoreCatalog } from "../../../prisma/data/l5r-4e-core/fr/catalog";
import { Attribute } from "@/generated/prisma/enums";
import {
  emptySheetDraft,
  prepareRankChange,
  previewSheetDraft,
  type SheetDraftBase,
} from "./sheet-draft";
import {
  learnedTechniqueSchema,
  planTechniques,
  techniqueInsightRank,
  type LearnedTechnique,
} from "./techniques";

const second: LearnedTechnique = {
  id: "mountain",
  name: "La montagne ne bouge pas",
  description: "",
  schoolName: "École de bushi Hida",
  schoolId: "hida",
  schoolRank: 2,
  insightRank: 2,
  source: { sourcebook: "Livre de base", page: 106 },
};
const path = {
  ...second,
  id: "rage",
  name: "La Rage du berserker",
  path: "crab-berserker",
  source: { sourcebook: "Livre de base", page: 251 },
};
const third = {
  ...second,
  id: "pincers",
  name: "Deux pinces, un seul esprit",
  schoolRank: 3,
  insightRank: 3,
};
const catalog = [second, path, third];
const scores = { earth: 3, perception: 2, honor: 30, skills: [], insightRank: 2 };
const training = { catalog, learned: [] };

test("le rang débloque la technique de l’école et Terre 4 ouvre la voie du Berserker", () => {
  assert.deepEqual(planTechniques(training, undefined, { ...scores, insightRank: 1 }).options, []);
  assert.deepEqual(planTechniques(training, undefined, scores).options, [second]);
  assert.deepEqual(planTechniques(training, undefined, { ...scores, earth: 4 }).options, [
    second,
    path,
  ]);
  assert.ok(planTechniques(training, { add: [path], remove: [] }, scores).error);
});

test("une voie remplace le rang sans doublon et le rang suivant revient à l’école", () => {
  const ready = { ...scores, earth: 4, insightRank: 3 };
  assert.ok(planTechniques(training, { add: [path, second], remove: [] }, ready).error);
  assert.ok(planTechniques(training, { add: [third], remove: [] }, ready).error);
  assert.ok(
    planTechniques(training, { add: [{ ...third, insightRank: 2 }], remove: [] }, ready).error,
  );
  const learned = planTechniques(training, { add: [path], remove: [] }, ready);
  assert.deepEqual(learned.options, [third]);
  assert.deepEqual(
    learned.learned?.map((t) => learnedTechniqueSchema.parse(t)),
    [path],
  );
  assert.deepEqual(planTechniques(training, { add: [path, third], remove: [] }, ready).options, []);
});

test("une technique conservée au-dessus du rang ne se rachète pas", () => {
  const known = { catalog, learned: [second] };
  assert.deepEqual(planTechniques(known, undefined, { ...scores, insightRank: 1 }).learned, [
    second,
  ]);
  assert.deepEqual(planTechniques(known, undefined, { ...scores, earth: 4 }).options, []);
  assert.ok(planTechniques(known, { add: [], remove: [2] }, scores).error);
  assert.ok(planTechniques(known, { add: [second], remove: [] }, scores).error);
  assert.ok(planTechniques(known, { add: [], remove: [3] }, scores).error);
});

const base: SheetDraftBase = {
  name: "Hida",
  notes: null,
  social: { honor: 30, taint: 0, glory: 10, infamy: 0, status: 10 },
  remainingXp: 0,
  spentXp: 0,
  traits: [],
  techniques: { catalog, learned: [second, third] },
  training: {
    skills: [],
    catalog: [],
    unresolvedSkills: [],
    attributes: Object.values(Attribute).map((attribute) => ({
      attribute,
      rank: 4,
      minimum: 2,
      legacyRank: 4,
      debits: [],
    })),
  },
};

test("une baisse de plusieurs rangs propose les techniques concernées sans toucher à la fiche avant confirmation", () => {
  const before = previewSheetDraft(base, emptySheetDraft);
  assert.equal(before.error, undefined);
  const draft = { ...emptySheetDraft, attributes: { VOID: 2, STAMINA: 2, REFLEXES: 2 } };
  const { loss } = prepareRankChange(base, before, draft);
  assert.ok(loss);
  assert.equal(loss.after, 1);
  assert.deepEqual(loss.saved, [second, third]);
  assert.deepEqual(previewSheetDraft(base, loss.keep).techniques?.learned, [second, third]);
  const dropped = previewSheetDraft(base, loss.drop);
  assert.equal(dropped.error, undefined);
  assert.deepEqual(dropped.techniques.learned, []);
  assert.deepEqual(before.techniques.learned, [second, third]);
  const restored = prepareRankChange(base, dropped, { ...loss.drop, attributes: {} });
  assert.equal(previewSheetDraft(base, restored.draft).dirty, false);
});

test("un achat en brouillon ne peut pas être enregistré au-dessus du rang final", () => {
  const original = { ...base, techniques: training };
  const draft = {
    ...emptySheetDraft,
    techniques: { add: [{ id: second.id, insightRank: 2 }], remove: [] },
  };
  const preview = previewSheetDraft(original, draft);
  assert.equal(preview.error, undefined);
  assert.equal(preview.dirty, true);
  const lower = { ...draft, attributes: { VOID: 2, STAMINA: 2, REFLEXES: 2 } };
  assert.ok(previewSheetDraft(original, lower).error);
  const { loss } = prepareRankChange(original, preview, lower);
  assert.deepEqual(loss?.affected, [second]);
  assert.deepEqual(loss?.drop.techniques.add, []);
});

test("un changement d’école réserve le rang d’entrée et décale les rangs de la nouvelle école", () => {
  const first = { schoolRank: 1, insightRank: 1 };
  const next = { schoolRank: 1, insightRank: 3 };
  assert.equal(techniqueInsightRank(first, 2, 3), 2);
  assert.equal(techniqueInsightRank(first, 3, 3), null);
  assert.equal(techniqueInsightRank(next, 1), null);
  assert.equal(techniqueInsightRank(next, 2), 4);
  assert.equal(techniqueInsightRank({ ...next, schoolRank: null }, 2), null);
});

test("une spécialisation exigée par une voie doit être acquise", () => {
  const mirumoto = { ...training, catalog: [{ ...path, path: "mirumoto-mountaineer" }] };
  const athletics = { slug: "athletics", rank: 3, selectedEmphases: [] };
  assert.deepEqual(
    planTechniques(mirumoto, undefined, { ...scores, skills: [athletics] }).options,
    [],
  );
  assert.equal(
    planTechniques(mirumoto, undefined, {
      ...scores,
      skills: [{ ...athletics, selectedEmphases: ["Escalade"] }],
    }).options?.length,
    1,
  );
});

test("une baisse signale aussi la perte de rang sans technique associée", () => {
  const original = { ...base, techniques: training };
  const before = previewSheetDraft(original, emptySheetDraft);
  assert.equal(before.error, undefined);
  const { loss } = prepareRankChange(original, before, {
    ...emptySheetDraft,
    attributes: { VOID: 3 },
  });
  assert.equal(loss?.before, 4);
  assert.equal(loss?.after, 3);
  assert.deepEqual(loss?.affected, []);
});

test("baisse et annulation en brouillon distinguent les dons enregistrés et les choix en cours", () => {
  const catalog = frenchCoreCatalog.tattoos;
  const tattoos = startingTattoos(togashiId, catalog);
  tattoos.known.push({
    tattooId: catalog[0].id,
    origin: "SCHOOL",
    schoolRank: 3,
    active: true,
    used: false,
  });
  const school = {
    ...base,
    tattoos,
    techniques: {
      catalog: [{ ...third, schoolId: togashiId }],
      learned: [{ ...third, schoolId: togashiId }],
    },
  };
  const selected = { ...emptySheetDraft, tattoos: [{ schoolRank: 3 as const, id: catalog[1].id }] };
  const before = previewSheetDraft(school, selected);
  assert.equal(before.error, undefined);
  const { loss } = prepareRankChange(school, before, {
    ...selected,
    attributes: { VOID: 2, STAMINA: 2 },
  });
  assert.ok(loss);
  assert.equal(loss.lostTattoos.length, 1);
  assert.equal(loss.pendingTattoos.length, 1);
  assert.equal(before.tattoos.acquired.length, 1);
  assert.equal(previewSheetDraft(school, loss.keep).tattoos?.added.length, 0);
  const dropped = previewSheetDraft(school, loss.drop);
  assert.equal(dropped.error, undefined);
  assert.equal(dropped.tattoos.acquired.length, 0);
  const restored = prepareRankChange(school, dropped, { ...loss.drop, attributes: {} });
  assert.equal(previewSheetDraft(school, restored.draft).dirty, false);
  assert.equal(tattoos.known[0].active, true);
});
