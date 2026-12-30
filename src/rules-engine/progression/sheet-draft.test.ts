import assert from "node:assert/strict";
import { test } from "node:test";

import { Attribute } from "@/generated/prisma/enums";
import {
  emptySheetDraft,
  previewSheetDraft,
  type SheetDraft,
  type SheetDraftBase,
} from "./sheet-draft";

const base: SheetDraftBase = {
  name: "Doji Ren",
  social: { honor: 35, glory: 10, status: 10 },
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
