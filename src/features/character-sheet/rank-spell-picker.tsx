"use client";

import { SheetHelp } from "./sheet-help";
import { SpellChoices } from "./spell-choices";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogFooter,
} from "@/components/ui/dialog";
import type { useSheetEditor } from "./sheet-editor";
import styles from "./character-sheet.module.css";

type Editor = ReturnType<typeof useSheetEditor>;

export function RankSpellPicker({ editor }: { editor: Editor }) {
  const { rankSpells, spellRank, setSpellRank } = editor;
  if (!rankSpells || (!rankSpells.groups.length && !rankSpells.added.length)) return null;
  const active = rankSpells.groups.find((g) => g.insightRank === spellRank);
  return (
    <div className={styles.sectionActions}>
      {rankSpells.groups.map(({ insightRank, remaining }) => (
        <div key={insightRank} className="mb-3">
          <p role="status" className={styles.spellChoiceAlert}>
            <TriangleAlert size={24} aria-hidden />
            <span>
              <SheetHelp topic="insightRank">Rang de Réputation {insightRank}</SheetHelp> ·{" "}
              {remaining} {remaining === 1 ? "sort gratuit à choisir" : "sorts gratuits à choisir"}
            </span>
          </p>
          {editor.active && (
            <button
              type="button"
              className={styles.actionButton}
              aria-haspopup="dialog"
              disabled={editor.pending}
              onClick={() => setSpellRank(insightRank)}
            >
              Choisir les sorts du rang {insightRank}
            </button>
          )}
        </div>
      ))}
      {rankSpells.added.map((spell) => (
        <button
          key={spell.slug}
          type="button"
          className={styles.actionButton}
          disabled={editor.pending}
          onClick={() => editor.removeRankSpell(spell.slug)}
        >
          Retirer « {spell.name} » du brouillon
        </button>
      ))}
      {editor.active && active && (
        <RankSpellDialog editor={editor} group={active} key={active.insightRank} />
      )}
    </div>
  );
}

function RankSpellDialog({
  editor,
  group,
}: {
  editor: Editor;
  group: NonNullable<Editor["rankSpells"]>["groups"][number];
}) {
  const { insightRank, schoolRank, remaining, options } = group;
  const [selected, setSelected] = useState<string[]>([]);
  const close = () => editor.setSpellRank(undefined);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="max-h-[90dvh] grid-rows-[auto_minmax(14rem,1fr)_auto] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pr-6">
          <DialogTitle>Sorts gratuits du rang {insightRank}</DialogTitle>
          <DialogDescription>
            <SheetHelp topic="schoolRank">Rang d’école {schoolRank}</SheetHelp> · 0 XP. Choisissez
            jusqu’à {remaining} {remaining === 1 ? "sort" : "sorts"}, puis enregistrez la fiche.
            Vous pouvez compléter ce choix plus tard.
          </DialogDescription>
        </DialogHeader>
        <SpellChoices
          options={options}
          selected={selected}
          onChange={setSelected}
          limit={remaining}
        />
        <DialogFooter className="sm:items-center">
          <span role="status" className="mr-auto">
            {selected.length} / {remaining}
          </span>
          <Button type="button" variant="outline" onClick={close}>
            Plus tard
          </Button>
          <Button
            type="button"
            disabled={!selected.length || editor.pending}
            onClick={() => {
              if (editor.addRankSpells(insightRank, selected)) close();
            }}
          >
            Ajouter la sélection
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
