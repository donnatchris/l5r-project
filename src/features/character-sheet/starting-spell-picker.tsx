"use client";

import { compareSpells } from "./spell-order";
import { Plus, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { readCharacter } from "@/features/character-builder/character-service";
import { Select, ringLabels } from "@/features/character-builder/components/fields";
import type { Ring } from "@/generated/prisma/enums";
import type { SpellOption } from "@/rules-engine/creation/character-catalog";
import {
  addStartingSpellChoices,
  eligibleSpells,
  evaluateStartingSpellChoices,
  type StartingSpellAddition,
  remainingStartingSpellChoices,
  spellRingsFor,
} from "@/rules-engine/creation/character-rules";

import { AcquisitionCard } from "./acquisition-picker";
import styles from "./character-sheet.module.css";
import type { useSheetEditor } from "./sheet-editor";

export function StartingSpellPicker({
  starting,
  spells,
  honor,
  knownSlugs,
  editor,
}: {
  starting: NonNullable<NonNullable<Awaited<ReturnType<typeof readCharacter>>>["startingSpells"]>;
  spells: SpellOption[];
  honor: number | null;
  knownSlugs: string[];
  editor: ReturnType<typeof useSheetEditor>;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<number>();
  const [element, setElement] = useState<Ring>();
  const [selection, setSelection] = useState<StartingSpellAddition[]>([]);
  const pending = editor.startingSpells ?? [];
  const choices = addStartingSpellChoices(starting.choices, pending) ?? starting.choices;
  const rules = starting.school.spellRules;
  const remaining = remainingStartingSpellChoices(rules, choices);
  if (!remaining && !pending.length) return null;

  const catalog = { school: starting.school, spells };
  const draft = {
    affinity: starting.affinity,
    spells: addStartingSpellChoices(choices, selection) ?? choices,
  };
  const issue =
    open && selection.length
      ? evaluateStartingSpellChoices(catalog, draft, starting.traitSlugs, honor, true).issues[0]
      : undefined;
  const groups = rules.entries.flatMap((entry, index) => {
    if (entry.kind !== "ELEMENT_CHOICE" && entry.kind !== "ELEMENT_GROUP") return [];
    const selected = choices[index]?.slugs ?? [];
    const count = entry.count - selected.length;
    if (count < 1) return [];
    const checked = selection.filter((item) => item.position === index);
    const fixedRing =
      entry.kind === "ELEMENT_CHOICE"
        ? entry.ring
        : (checked[0]?.ring ?? (selected.length ? choices[index]?.ring : undefined));
    const label =
      entry.kind === "ELEMENT_CHOICE"
        ? ringLabels[entry.ring]
        : `Groupe ${index + 1}${entry.tradition === "MAHO" ? " · Mahō" : ""}`;
    return [
      {
        index,
        label,
        count,
        checked,
        selected,
        fixedRing,
        rings: spellRingsFor(catalog, draft, index),
      },
    ];
  });
  const active =
    groups.find((group) => group.index === position) ??
    groups.find((group) => group.rings.length) ??
    groups[0];
  const ring = active?.fixedRing || element;
  const eligible =
    open && active && ring
      ? eligibleSpells(
          catalog,
          {
            ...draft,
            spells: { ...draft.spells, [active.index]: { ring, slugs: active.selected } },
          },
          active.index,
          starting.traitSlugs,
          honor,
        ).filter(
          ({ slug }) =>
            !active.selected.includes(slug) &&
            !knownSlugs.includes(slug) &&
            !editor.freeAdditions.some(item => item.kind === "spell" && item.slug === slug) &&
            !editor.rankSpells?.added.some((s) => s.slug === slug),
        )
      : [];

  // Keep checked spells removable if an earlier group changes their eligibility.
  const candidates =
    open && active
      ? spells
          .filter(
            (spell) =>
              eligible.includes(spell) || active.checked.some(({ slug }) => slug === spell.slug),
          )
          .sort(compareSpells)
      : [];

  return (
    <div className={styles.sectionActions}>
      {remaining > 0 && (
        <p role="status" className={styles.spellChoiceAlert}>
          <TriangleAlert size={24} aria-hidden="true" />
          {remaining} {remaining === 1 ? "sort de départ à choisir" : "sorts de départ à choisir"}
        </p>
      )}
      {pending.length > 0 && (
        <div>
          <p>
            À enregistrer ·{" "}
            {pending
              .map(({ slug }) => spells.find((spell) => spell.slug === slug)?.name ?? slug)
              .join(", ")}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={editor.pending}
            onClick={() => editor.removeStartingSpell(pending[pending.length - 1].slug)}
          >
            Retirer le dernier choix
          </Button>
        </div>
      )}
      {remaining > 0 && (
        <button
          type="button"
          className={styles.actionButton}
          aria-haspopup="dialog"
          disabled={editor.pending}
          onClick={() => {
            if (!editor.active) editor.begin();
            setSelection([]);
            setPosition(undefined);
            setElement(undefined);
            setOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          {remaining === 1 ? "Ajouter un sort" : "Ajouter des sorts"}
        </button>
      )}
      <Dialog open={open && editor.active} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] grid-rows-[auto_auto_minmax(8rem,1fr)_auto] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="pr-6">
            <DialogTitle>Choisir les sorts de départ</DialogTitle>
            <DialogDescription>
              Cochez les sorts de chaque groupe, puis ajoutez votre sélection à la fiche.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Groupes de sorts">
              {groups.map((group) => (
                <Button
                  key={group.index}
                  type="button"
                  size="sm"
                  variant={active === group ? "default" : "outline"}
                  aria-pressed={active === group}
                  onClick={() => {
                    if (active === group) return;
                    setPosition(group.index);
                    setElement(undefined);
                  }}
                >
                  {group.label} · {group.checked.length}/{group.count}
                </Button>
              ))}
            </div>
            {active && !active.fixedRing && active.rings.length > 0 && (
              <Select
                label="Élément du groupe"
                value={element ?? ""}
                onChange={(event) => setElement(event.target.value as Ring)}
              >
                <option value="">Choisir un élément</option>
                {active.rings.map((value) => (
                  <option key={value} value={value}>
                    {ringLabels[value]}
                  </option>
                ))}
              </Select>
            )}
          </div>
          <div
            key={`${active?.index}-${ring}`}
            className="-m-1 grid content-start gap-3 overflow-y-auto p-1"
          >
            {active && ring && candidates.length > 0 ? (
              candidates.map((spell) => {
                const checked = active.checked.some(({ slug }) => slug === spell.slug);
                const disabled = !checked && active.checked.length >= active.count;
                return (
                  <AcquisitionCard
                    key={spell.id}
                    option={spell}
                    details={
                      <strong>
                        {ringLabels[ring]} · Maîtrise {spell.masteryLevel}
                      </strong>
                    }
                  >
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-primary"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => {
                        setElement(ring);
                        setSelection(
                          checked
                            ? selection.filter(({ slug }) => slug !== spell.slug)
                            : [...selection, { position: active.index, ring, slug: spell.slug }],
                        );
                      }}
                    />
                  </AcquisitionCard>
                );
              })
            ) : (
              <p role="status" className="overflow-y-auto text-sm text-muted-foreground">
                {!active
                  ? "Tous les sorts de départ ont été choisis."
                  : !active.rings.length
                    ? "Choisissez d’abord un sort dans le groupe précédent."
                    : ring
                      ? "Aucun sort disponible pour cet élément."
                      : "Choisissez un élément pour consulter les sorts disponibles."}
              </p>
            )}
          </div>
          <DialogFooter className="sm:flex-wrap sm:items-center">
            <span role="status" className="mr-auto text-sm font-medium">
              {issue ??
                `${selection.length} / ${remaining} sélectionné${selection.length > 1 ? "s" : ""}`}
            </span>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button
              type="button"
              disabled={!selection.length || !!issue || editor.pending}
              onClick={() => {
                if (editor.addStartingSpells(selection)) setOpen(false);
              }}
            >
              {selection.length > 1 ? `Ajouter les ${selection.length} sorts` : "Ajouter le sort"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
