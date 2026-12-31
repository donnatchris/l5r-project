"use client";

import { ringLabels } from "@/features/character-builder/components/fields";
import { kataRequiredRingRank } from "@/rules-engine/creation/catalog-rules";
import { AcquisitionPicker } from "./acquisition-picker";
import styles from "./character-sheet.module.css";
import type { useSheetEditor } from "./sheet-editor";

export function KataPicker({
  editor,
  schoolId,
  remainingXp,
}: {
  editor: ReturnType<typeof useSheetEditor>;
  schoolId: string;
  remainingXp: number;
}) {
  return (
    <div className={`${styles.sectionActions} flex flex-wrap gap-2 empty:hidden`}>
      {editor.preview?.katas.map(({ id, name, masteryLevel }) => (
        <button
          type="button"
          className={styles.actionButton}
          key={id}
          disabled={editor.pending}
          onClick={() => editor.removeKata(id)}
        >
          Annuler l’acquisition de {name} · {masteryLevel} XP
        </button>
      ))}
      <AcquisitionPicker
        title="Acquérir un nouveau kata"
        hint={`${remainingXp} XP disponibles · Choisissez un kata, puis enregistrez la fiche pour le conserver.`}
        confirm="Acquérir le kata"
        options={editor.availableKatas}
        pending={editor.pending}
        acquire={(kata) => editor.buyKata(kata.id)}
        unavailable={(kata) => (kata.masteryLevel > remainingXp ? "XP insuffisants" : undefined)}
        details={(kata) => (
          <strong>
            {ringLabels[kata.ring]} {kataRequiredRingRank(kata, schoolId)} requis ·{" "}
            {kata.masteryLevel} XP
          </strong>
        )}
      />
    </div>
  );
}
