"use client";

import { compareSpells } from "./spell-order";
import { useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { TriangleAlert, Wind, Mountain, Waves, Flame, CircleDot, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogFooter,
} from "@/components/ui/dialog";
import { ringLabels } from "@/features/character-builder/components/fields";
import { AcquisitionCard } from "./acquisition-picker";
import type { useSheetEditor } from "./sheet-editor";
import styles from "./character-sheet.module.css";

const elements = [
  { key: "ALL", icon: ScrollText },
  { key: "AIR", icon: Wind },
  { key: "EARTH", icon: Mountain },
  { key: "WATER", icon: Waves },
  { key: "FIRE", icon: Flame },
  { key: "VOID", icon: CircleDot },
] as const;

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
            Rang de Réputation {insightRank} · {remaining}{" "}
            {remaining === 1 ? "sort gratuit à choisir" : "sorts gratuits à choisir"}
          </p>
          <button
            type="button"
            className={styles.actionButton}
            aria-haspopup="dialog"
            disabled={editor.pending}
            onClick={() => setSpellRank(insightRank)}
          >
            Choisir les sorts du rang {insightRank}
          </button>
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
      {active && <RankSpellDialog editor={editor} group={active} key={active.insightRank} />}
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
  const [search, setSearch] = useState("");
  const close = () => editor.setSpellRank(undefined);
  const matches = options
    .filter((s) =>
      [s.name, ...s.rings.map((r) => ringLabels[r])].some((text) =>
        text.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    )
    .sort(compareSpells);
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
            Rang d’école {schoolRank} · 0 XP. Choisissez jusqu’à {remaining}{" "}
            {remaining === 1 ? "sort" : "sorts"}, puis enregistrez la fiche. Vous pouvez compléter
            ce choix plus tard.
          </DialogDescription>
        </DialogHeader>
        <Tabs.Root
          defaultValue="ALL"
          className="grid min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-3"
        >
          <Tabs.List aria-label="Élément du sort" className="grid grid-cols-6 border-b">
            {elements.map(({ key, icon: Icon }) => (
              <Tabs.Tab
                key={key}
                value={key}
                className="flex cursor-pointer flex-col items-center justify-center gap-1 border-b-2 border-transparent py-2 text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:ring-2 sm:flex-row sm:gap-2 sm:text-sm data-active:border-primary data-active:bg-primary/5 data-active:text-primary"
              >
                <Icon size={16} aria-hidden />
                {key === "ALL" ? "Tous" : ringLabels[key]}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          <input
            type="search"
            aria-label="Rechercher par nom ou élément"
            placeholder="Nom du sort ou élément"
            className="rounded-lg border p-2"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {elements.map(({ key }) => {
            const visible =
              key === "ALL" ? matches : matches.filter((spell) => spell.rings.includes(key));
            return (
              <Tabs.Panel
                key={key}
                value={key}
                className="hidden:hidden -m-1 grid content-start gap-3 overflow-y-auto p-1"
              >
                {!visible.length && (
                  <p>
                    {search.trim()
                      ? "Aucun résultat dans cet onglet."
                      : "Aucun sort disponible pour cet élément."}
                  </p>
                )}
                {visible.map((spell) => {
                  const checked = selected.includes(spell.slug);
                  return (
                    <AcquisitionCard
                      key={spell.id}
                      option={spell}
                      details={
                        <strong>
                          {spell.rings.map((r) => ringLabels[r]).join(", ")} · Maîtrise{" "}
                          {spell.masteryLevel}
                        </strong>
                      }
                    >
                      <input
                        type="checkbox"
                        className="size-4 shrink-0 accent-primary"
                        checked={checked}
                        disabled={!checked && selected.length >= remaining}
                        onChange={() =>
                          setSelected(
                            checked
                              ? selected.filter((s) => s !== spell.slug)
                              : [...selected, spell.slug],
                          )
                        }
                      />
                    </AcquisitionCard>
                  );
                })}
              </Tabs.Panel>
            );
          })}
        </Tabs.Root>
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
