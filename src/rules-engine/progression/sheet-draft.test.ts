import assert from "node:assert/strict";
import { test } from "node:test";

import { Attribute } from "@/generated/prisma/enums";
import {
  emptySheetDraft,
  previewSheetDraft,
  sheetDraftSchema,
  suggestedFreeCost,
  type SheetDraft,
  type SheetDraftBase,
} from "./sheet-draft";

const base: SheetDraftBase = {
  name: "Doji Ren",
  notes: null,
  social: { honor: 35, taint: 0, glory: 10, infamy: 0, status: 10 },
  remainingXp: 1,
  spentXp: 5,
  traits: [{ trait: { slug: "enlightened" }, choices: {} }],
  training: {
    attributes: Object.values(Attribute).map((attribute) => ({
      attribute,
      rank: 2,
      minimum: 2,
      legacyRank: 2,
      debits: [],
    })),
    skills: [
      {
        id: "school",
        name: "Étiquette",
        slug: "etiquette",
        category: "HIGH",
        rank: 3,
        minimum: 1,
        legacyRank: 1,
        debits: [
          { id: "third", amount: 4 },
          { id: "second", amount: 2 },
        ],
        schoolSkill: true,
        selectedEmphases: ["Courtoisie"],
        emphasisMode: "LISTED",
        emphases: [
          { id: "courtesy", name: "Courtoisie" },
          { id: "protocol", name: "Protocole" },
        ],
        masteries: [],
        usualAttributes: ["AWARENESS"],
      },
    ],
    unresolvedSkills: [],
    catalog: [
      {
        id: "new",
        name: "Kenjutsu",
        slug: "kenjutsu",
        category: "BUGEI",
        emphasisMode: "OPEN",
        emphases: [],
        masteries: [],
        usualAttributes: ["AGILITY"],
      },
    ],
  },
};

function preview(changes: Partial<SheetDraft>) {
  const result = previewSheetDraft(base, { ...emptySheetDraft, ...changes });
  assert.equal(result.error, undefined);
  return result;
}

test("un aller-retour au rang enregistré annule la modification et son effet sur les XP", () => {
  const down = preview({ skills: { school: 2 } });
  assert.equal(down.remainingXp, 5);
  assert.deepEqual(down.skillEdits?.[0].refunds, [{ id: "third", amount: 4 }]);
  const original = preview({ skills: { school: 3 } });
  assert.equal(original.remainingXp, 1);
  assert.equal(original.dirty, false);
  assert.deepEqual(original.skillEdits, []);
});

test("l’aperçu additionne achats et ajustements et recalcule les Anneaux et la Réputation", () => {
  const result = preview({
    xp: 2,
    attributes: { VOID: 3 },
    skills: { new: 1 },
    emphases: [{ skillId: "new", choice: { name: "Katana" } }],
  });
  assert.equal(result.remainingXp, -16);
  assert.equal(result.spentXp, 24);
  assert.equal(result.rings?.VOID, 3);
  assert.equal(result.insight?.insight, 114);
  assert.deepEqual(result.acquired?.find(({ id }) => id === "new")?.selectedEmphases, ["Katana"]);
});

test("le plancher et le quota de spécialisations sont vérifiés sur le rang cible", () => {
  assert.match(
    previewSheetDraft(base, { ...emptySheetDraft, skills: { school: 0 } }).error ?? "",
    /minimum/,
  );
  assert.match(
    previewSheetDraft(base, {
      ...emptySheetDraft,
      skills: { school: 2 },
      emphases: [{ skillId: "school", choice: { id: "protocol" } }],
    }).error ?? "",
    /spécialisation/,
  );
});

test("le nom peut rendre le brouillon modifié à lui seul", () => {
  const change = preview({ name: "  Doji Haru  " });
  assert.equal(change.dirty, true);
  assert.equal(change.nameChange, "Doji Haru");
  assert.equal(change.remainingXp, base.remainingXp);
  assert.equal(preview({ name: " Doji Ren " }).dirty, false);
});

test("la sélection d’un sort de départ déclenche l’enregistrement sans coût d’XP", () => {
  const result = preview({ startingSpells: [{ position: 3, ring: "AIR", slug: "blessed-wind" }] });
  assert.equal(result.dirty, true);
  assert.equal(result.remainingXp, base.remainingXp);
});

test("l’achat d’un kata sur la fiche applique son coût et vérifie l’anneau requis", () => {
  const kataBase: SheetDraftBase = {
    ...base,
    remainingXp: 10,
    katas: {
      access: { schoolId: "school", schoolTypes: ["BUSHI"] },
      prerequisites: { selectedTraitSlugs: [] },
      catalog: [
        {
          id: "kata",
          slug: "kata",
          name: "Kata",
          description: "Effet du kata",
          ring: "FIRE",
          masteryLevel: 3,
          schoolAccess: "LISTED_SCHOOLS",
          source: { sourcebook: "L5R 4e", page: 259 },
          listedSchoolIds: ["school"],
          listedClanIds: [],
        },
      ],
    },
  };
  const draft: SheetDraft = { ...emptySheetDraft, katas: ["kata"] };
  assert.ok(previewSheetDraft(kataBase, draft).error);
  const ready: SheetDraft = { ...draft, xp: 20, attributes: { AGILITY: 3, INTELLIGENCE: 3 } };
  const result = previewSheetDraft(kataBase, ready);
  assert.equal(result.error, undefined);
  assert.deepEqual(
    result.katas?.map(({ id }) => id),
    ["kata"],
  );
  assert.equal(result.remainingXp, 3);
  assert.ok(previewSheetDraft(kataBase, { ...ready, xp: 0 }).error);
});

test("les réponses seules rendent le brouillon modifié et conservent les retours à la ligne", () => {
  const text = "Une réponse\nsur deux lignes.";
  const result = preview({ questionAnswers: { 1: text, 20: "" } });

  assert.equal(result.dirty, true);
  assert.deepEqual(result.answerChanges, [{ position: 1, text }]);
});

test("une réponse peut être effacée ou rétablie à sa valeur enregistrée", () => {
  const existing = { ...base, questionAnswers: { 1: "Clan du Crabe" } };

  const cleared = previewSheetDraft(existing, { ...emptySheetDraft, questionAnswers: { 1: " " } });
  assert.equal(cleared.error, undefined);
  assert.equal(cleared.dirty, true);
  assert.deepEqual(cleared.answerChanges, [{ position: 1, text: "" }]);

  const unchanged = previewSheetDraft(existing, {
    ...emptySheetDraft,
    questionAnswers: { 1: "Clan du Crabe" },
  });
  assert.equal(unchanged.error, undefined);
  assert.equal(unchanged.dirty, false);
});

test("le brouillon valide la position et le texte des réponses", () => {
  for (const questionAnswers of [{ 21: "Texte" }, { 1: null }, { 1: "a".repeat(4001) }]) {
    assert.equal(
      sheetDraftSchema.safeParse({ ...emptySheetDraft, questionAnswers }).success,
      false,
    );
  }
});

test("les notes peuvent être ajoutées, effacées ou rétablies dans le brouillon", () => {
  const notes = "Première ligne\nDeuxième ligne";
  const added = preview({ notes });
  assert.equal(added.dirty, true);
  assert.equal(added.notesChange, notes);

  const existing = { ...base, notes };
  const cleared = previewSheetDraft(existing, { ...emptySheetDraft, notes: " " });
  assert.equal(cleared.error, undefined);
  assert.equal(cleared.dirty, true);
  assert.equal(cleared.notesChange, "");

  const unchanged = previewSheetDraft(existing, { ...emptySheetDraft, notes });
  assert.equal(unchanged.error, undefined);
  assert.equal(unchanged.dirty, false);
});

test("une réponse existante au-delà de la nouvelle limite peut être modifiée sans être rallongée", () => {
  const longAnswer = "a".repeat(1500);
  const legacy = { ...base, questionAnswers: { 1: longAnswer } };
  const draft = { ...emptySheetDraft, questionAnswers: { 1: longAnswer } };

  assert.equal(previewSheetDraft(base, draft).error !== undefined, true);
  assert.equal(previewSheetDraft(legacy, draft).error, undefined);
  assert.equal(
    previewSheetDraft(legacy, { ...draft, questionAnswers: { 1: "b".repeat(1500) } }).error,
    undefined,
  );
  assert.equal(
    previewSheetDraft(legacy, { ...draft, questionAnswers: { 1: longAnswer + "a" } }).error !==
      undefined,
    true,
  );
});

test("les notes acceptent un texte long", () => {
  assert.equal(
    sheetDraftSchema.safeParse({ ...emptySheetDraft, notes: "a".repeat(16000) }).success,
    true,
  );
  assert.equal(
    sheetDraftSchema.safeParse({ ...emptySheetDraft, notes: "a".repeat(16001) }).success,
    false,
  );
});

test("passage au rang 2 d’un shugenja : trois sorts gratuits, sans double attribution", () => {
  const shugenja: SheetDraftBase = {
    ...base,
    training: {
      ...base.training!,
      unresolvedSkills: Array.from({ length: 9 }, () => ({
        name: "Compétence",
        rank: 5,
        emphases: [],
      })),
    },
    rankSpells: {
      steps: [
        {
          schoolRank: 1,
          insightRank: 1,
          affinity: { affinity: "EARTH", deficiency: "AIR", mahoAffinity: false },
        },
      ],
      known: ["connu"],
      learned: [],
      traits: [],
      catalog: ["a", "b", "c", "d", "connu", "air", "vide"].map((slug) => ({
        id: slug,
        slug,
        name: slug,
        description: "",
        source: { sourcebook: "Test", page: 1 },
        tradition: "SHUGENJA",
        rings: [slug === "air" ? "AIR" : slug === "vide" ? "VOID" : "EARTH"],
        masteryLevel: slug === "air" ? 2 : slug === "vide" ? 1 : 3,
        prerequisites: slug === "vide" ? { requiresTraitSlugs: ["ishiken-do"] } : undefined,
      })),
    },
  };
  const draft = { ...emptySheetDraft, xp: 30, attributes: { VOID: 3 } };
  const choices = ["a", "b", "c"].map((slug) => ({ slug, insightRank: 2 }));
  const before = previewSheetDraft(shugenja, emptySheetDraft);
  assert.deepEqual(before.rankSpells?.groups, []);
  const after = previewSheetDraft(shugenja, draft);
  assert.equal(after.insight?.insightRank, 2);
  assert.equal(after.rankSpells?.groups[0].remaining, 3);
  assert.deepEqual(
    after.rankSpells?.groups[0].options.map((s) => s.slug),
    ["a", "b", "c", "d"],
  );
  const selected = previewSheetDraft(shugenja, { ...draft, rankSpells: choices });
  assert.equal(selected.error, undefined);
  assert.equal(selected.remainingXp, after.remainingXp);
  assert.equal(selected.spentXp, after.spentXp);
  assert.equal(selected.rankSpells.added.length, 3);
  assert.deepEqual(selected.rankSpells.groups, []);
  for (const slug of ["a", "d", "connu"]) {
    assert.ok(
      previewSheetDraft(shugenja, { ...draft, rankSpells: [...choices, { slug, insightRank: 2 }] })
        .error,
    );
  }
  assert.ok(previewSheetDraft(base, { ...draft, rankSpells: choices }).error);
  assert.ok(previewSheetDraft(shugenja, { ...emptySheetDraft, rankSpells: choices }).error);
  const saved = {
    ...shugenja,
    rankSpells: { ...shugenja.rankSpells!, learned: choices, known: choices.map((s) => s.slug) },
  };
  assert.deepEqual(previewSheetDraft(saved, draft).rankSpells?.groups, []);
  assert.ok(
    previewSheetDraft(saved, { ...draft, rankSpells: [{ slug: "d", insightRank: 2 }] }).error,
  );
});

test("le coût suggéré reprend la maîtrise ou le rang, avec 1 XP par défaut", () => {
  assert.equal(suggestedFreeCost({ masteryLevel: 3 }), 3);
  assert.equal(suggestedFreeCost({ rank: 4 }), 4);
  assert.equal(suggestedFreeCost({ rank: null }), 1);
});

test("les ajouts libres débitent les XP sans consommer de choix de rang", () => {
  const freeAdditions = (["spell", "technique", "kata"] as const).map((kind) => ({
    kind,
    id: kind,
    slug: kind,
    name: kind,
    cost: 2,
  }));
  const draft = sheetDraftSchema.parse({ ...emptySheetDraft, freeAdditions, xp: 5 });
  assert.ok(previewSheetDraft(base, { ...draft, xp: 4 }).error);
  for (const cost of [undefined, -1, 1.5]) {
    assert.equal(
      sheetDraftSchema.safeParse({ ...draft, freeAdditions: [{ ...freeAdditions[0], cost }] })
        .success,
      false,
    );
  }
  const result = previewSheetDraft(base, draft);
  assert.equal(result.error, undefined);
  assert.equal(result.dirty, true);
  assert.equal(result.remainingXp, 0);
  assert.equal(result.spentXp, 11);
  const removed = previewSheetDraft(base, { ...draft, freeAdditions: freeAdditions.slice(1) });
  assert.equal(removed.remainingXp, 2);
  assert.equal(removed.spentXp, 9);
  assert.deepEqual(result.katas, []);
  assert.deepEqual(result.techniques.learned, []);
  assert.deepEqual(result.rankSpells.added, []);
  assert.equal(previewSheetDraft(base, { ...draft, xp: 0, freeAdditions: [] }).dirty, false);
});

test("les trois ajouts libres acceptent zéro XP sans modifier les soldes", () => {
  const draft = sheetDraftSchema.parse({
    ...emptySheetDraft,
    freeAdditions: ["spell", "technique", "kata"].map((kind) => ({
      kind,
      id: kind,
      name: kind,
      slug: kind,
      cost: 0,
    })),
  });
  const result = previewSheetDraft({ ...base, remainingXp: 0 }, draft);
  assert.equal(result.error, undefined);
  assert.equal(result.dirty, true);
  assert.equal(result.remainingXp, 0);
  assert.equal(result.spentXp, base.spentXp);
});

test("un ajout libre ne peut pas être sélectionné deux fois", () => {
  const spell = { kind: "spell", id: "s", slug: "sense", name: "Détection", cost: 1 } as const;
  const draft = { ...emptySheetDraft, freeAdditions: [spell] };
  assert.ok(previewSheetDraft(base, { ...draft, freeAdditions: [spell, spell] }).error);
  assert.ok(
    previewSheetDraft(base, {
      ...draft,
      startingSpells: [{ position: 0, ring: "AIR", slug: spell.slug }],
    }).error,
  );
  assert.ok(
    previewSheetDraft(base, { ...draft, rankSpells: [{ insightRank: 2, slug: spell.slug }] }).error,
  );
  assert.equal(
    sheetDraftSchema.safeParse({ ...draft, freeAdditions: [{ ...spell, kind: "skill" }] }).success,
    false,
  );
});

function kihoSheet(): SheetDraftBase {
  const option = {
    id: "air",
    slug: "air",
    name: "Poing de l’Air",
    description: "Air",
    ring: "AIR",
    masteryLevel: 3,
    type: "INTERNAL",
    atemi: false,
    source: { sourcebook: "Livre de base", page: 262 },
  } as const;
  const school = {
    id: "temple",
    slug: "temple",
    types: ["MONK" as const],
    kihoRules: { starting: 3, perAdditionalSchoolRank: 2, sourcePage: 231 },
  };
  return {
    ...base,
    kihos: {
      known: [],
      optional: false,
      friend: false,
      catalog: [option],
      steps: [{ school, insightRank: 1, schoolRank: 1 }],
    },
  };
}

test("Les kiho gratuits, achats et ajouts libres partagent le même contrôle du budget et des doublons", () => {
  const sheet = kihoSheet();
  const buy = { ...emptySheetDraft, kihos: [{ id: "air" }] };
  assert.match(previewSheetDraft(sheet, buy).error ?? "", /XP insuffisants/);
  const paid = previewSheetDraft(sheet, { ...buy, xp: 2 });
  assert.equal(paid.error, undefined);
  assert.equal(paid.remainingXp, 0);
  assert.equal(paid.spentXp, 8);
  assert.equal(paid.kihos.groups[0].remaining, 3);
  const grant = { ...emptySheetDraft, kihos: [{ id: "air", insightRank: 1 }] };
  const learned = previewSheetDraft(sheet, grant);
  assert.equal(learned.error, undefined);
  assert.equal(learned.remainingXp, 1);
  assert.equal(learned.dirty, true);
  assert.equal(learned.kihos.groups[0].remaining, 2);
  const freeAdditions = [
    { kind: "kiho" as const, id: "air", slug: "air", name: "Poing de l’Air", cost: 0 },
  ];
  assert(previewSheetDraft(sheet, { ...grant, freeAdditions }).error);
  const free = previewSheetDraft(sheet, { ...emptySheetDraft, freeAdditions });
  assert.equal(free.error, undefined);
  assert.equal(free.kihos.groups[0].remaining, 3);
  assert.equal(free.kihos.groups[0].options.length, 0);
});

test("la feuille ajuste la Souillure et l’Infamie en points sans modifier les autres scores", () => {
  const draft = sheetDraftSchema.parse({ ...emptySheetDraft, social: { taint: 5, infamy: 12 } });
  const preview = previewSheetDraft(base, draft);
  assert.deepEqual(preview.social, { ...base.social, taint: 5, infamy: 12 });
  assert.equal(preview.dirty, true);
});

test("l’Honneur se modifie manuellement en points entre 0 et 100", () => {
  for (const honor of [0, 33, 38, 100]) {
    const draft = sheetDraftSchema.parse({ ...emptySheetDraft, social: { honor } });
    const preview = previewSheetDraft(base, draft);
    assert.equal(preview.social?.honor, honor);
    assert.equal(preview.dirty, true);
  }
  for (const honor of [-1, 101, 3.5]) {
    assert.equal(
      sheetDraftSchema.safeParse({ ...emptySheetDraft, social: { honor } }).success,
      false,
    );
  }
});

test("avantages et désavantages se cumulent dans le brouillon et se retirent sans perdre les autres modifications", () => {
  const trait = {
    id: "a",
    slug: "a",
    name: "Avantage",
    description: "",
    kind: "ADVANTAGE",
    subtype: "SOCIAL",
    basePoints: 3,
    source: { sourcebook: "Livre de base", page: 146 },
  } as const;
  const sheet: SheetDraftBase = {
    ...base,
    campaign: {
      context: { ownedTraits: [], affiliationSlugs: [], choiceAffiliationSlugs: [] },
      traits: [trait, { ...trait, id: "d", slug: "d", name: "Désavantage", kind: "DISADVANTAGE" }],
      schools: [],
    },
  };
  const purchase = {
    traitId: "a",
    mode: "PURCHASE",
    note: "Accord en campagne",
    gmApproved: true,
    choices: {},
  } as const;
  const grant = { ...purchase, traitId: "d", mode: "GRANT" } as const;
  const draft = sheetDraftSchema.parse({
    ...emptySheetDraft,
    xp: 2,
    notes: "En cours",
    acquisitions: [purchase, grant],
  });
  const result = previewSheetDraft(sheet, draft);
  assert.equal(result.error, undefined);
  assert.equal(result.remainingXp, 0);
  assert.equal(result.spentXp, 8);
  assert.deepEqual(
    result.campaign.entries.map((entry) => entry.cost),
    [3, 0],
  );
  const combined = { ...sheet, kihos: kihoSheet().kihos };
  const both = { ...draft, kihos: [{ id: "air" }], xp: 5 };
  const purchases = previewSheetDraft(combined, both);
  assert.equal(purchases.error, undefined);
  assert.equal(purchases.remainingXp, 0);
  assert.equal(purchases.spentXp, 11);
  assert.equal(purchases.kihos.added.length, 1);
  assert.equal(purchases.campaign.entries.length, 2);
  assert.match(previewSheetDraft(combined, { ...both, xp: 4 }).error ?? "", /budget/);

  const removed = previewSheetDraft(sheet, { ...draft, acquisitions: [grant] });
  assert.equal(removed.remainingXp, 3);
  assert.equal(removed.notesChange, "En cours");
  assert.equal(previewSheetDraft(sheet, { ...emptySheetDraft, acquisitions: [grant] }).dirty, true);
  assert.match(previewSheetDraft(sheet, { ...draft, xp: 1 }).error ?? "", /budget/);
  assert.match(
    previewSheetDraft(sheet, { ...draft, acquisitions: [{ ...purchase, gmApproved: false }] })
      .error ?? "",
    /accord/,
  );
  assert.equal(
    sheetDraftSchema.safeParse({ ...draft, acquisitions: [{ ...purchase, cost: 0 }] }).success,
    false,
  );
});

test("Une compétence hors sources reste acquise sans pouvoir être améliorée", () => {
  const training = base.training!;
  const restricted = {
    ...base,
    training: {
      ...training,
      skills: training.skills.map((skill) => ({ ...skill, sourceRestricted: true })),
    },
  };
  assert.equal(previewSheetDraft(restricted, emptySheetDraft).acquired?.[0].rank, 3);
  assert.match(
    previewSheetDraft(restricted, { ...emptySheetDraft, skills: { school: 4 } }).error ?? "",
    /indisponible/,
  );
  assert.match(
    previewSheetDraft(restricted, {
      ...emptySheetDraft,
      emphases: [{ skillId: "school", choice: { id: "protocol" } }],
    }).error ?? "",
    /indisponible/,
  );
});
