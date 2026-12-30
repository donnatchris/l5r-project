"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  remainingStartingSpellChoices,
  spellRingsFor,
} from "@/rules-engine/creation/character-rules";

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
  const [rings, setRings] = useState<Partial<Record<number, Ring>>>({});
  const pending = editor.startingSpells ?? [];
  const choices = addStartingSpellChoices(starting.choices, pending) ?? starting.choices;
  const rules = starting.school.spellRules;
  const remaining = remainingStartingSpellChoices(rules, choices);
  if (!remaining && !pending.length) return null;

  return (
    <div className={styles.sectionActions}>
      <p role="status">
        {remaining} {remaining === 1 ? "sort de départ à choisir" : "sorts de départ à choisir"}
      </p>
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
          disabled={editor.pending}
          onClick={() => {
            if (!editor.active) editor.begin();
            setRings({});
            setOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Ajouter un sort
        </button>
      )}
      <Dialog open={open && editor.active} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ajouter un sort de départ</DialogTitle>
            <DialogDescription>
              Choisissez un sort accordé par votre école, puis enregistrez la fiche.
            </DialogDescription>
          </DialogHeader>
          {rules.entries.map((entry, position) => {
            if (entry.kind !== "ELEMENT_CHOICE" && entry.kind !== "ELEMENT_GROUP") return null;
            const group = choices[position];
            const selected = group?.slugs ?? [];
            const count = entry.count - selected.length;
            if (count < 1) return null;
            const catalog = { school: starting.school, spells };
            const draft = { affinity: starting.affinity, spells: choices };
            const allowedRings = spellRingsFor(catalog, draft, position);
            const ring =
              entry.kind === "ELEMENT_CHOICE" ? entry.ring : group?.ring || rings[position];
            const candidates = ring
              ? eligibleSpells(
                  catalog,
                  { ...draft, spells: { ...choices, [position]: { ring, slugs: selected } } },
                  position,
                  starting.traitSlugs,
                  honor,
                ).filter(({ slug }) => !selected.includes(slug) && !knownSlugs.includes(slug))
              : [];
            const groupLabel =
              entry.kind === "ELEMENT_CHOICE"
                ? ringLabels[entry.ring]
                : entry.tradition === "MAHO"
                  ? `Groupe ${position + 1} · Mahō`
                  : `Groupe ${position + 1}`;
            return (
              <fieldset key={position} className="grid gap-2 rounded border border-border p-3">
                <legend className="px-1 text-sm font-medium">
                  {groupLabel} · {count} à choisir
                </legend>
                {entry.kind === "ELEMENT_GROUP" && !selected.length && (
                  <Select
                    label="Élément du groupe"
                    value={ring ?? ""}
                    disabled={!allowedRings.length}
                    onChange={(event) =>
                      setRings({ ...rings, [position]: event.target.value as Ring })
                    }
                  >
                    <option value="">Choisir un élément</option>
                    {allowedRings.map((value) => (
                      <option key={value} value={value}>
                        {ringLabels[value]}
                      </option>
                    ))}
                  </Select>
                )}
                {!allowedRings.length && (
                  <p className="text-sm">Choisissez d’abord un sort dans le groupe précédent.</p>
                )}
                {ring && (
                  <Select
                    label="Sort"
                    value=""
                    disabled={!candidates.length}
                    onChange={(event) => {
                      if (
                        event.target.value &&
                        editor.addStartingSpell({ position, ring, slug: event.target.value })
                      )
                        setOpen(false);
                    }}
                  >
                    <option value="">
                      {candidates.length ? "Choisir un sort" : "Aucun sort disponible"}
                    </option>
                    {candidates.map(({ slug, name, masteryLevel }) => (
                      <option key={slug} value={slug}>
                        {name} · maîtrise {masteryLevel}
                      </option>
                    ))}
                  </Select>
                )}
              </fieldset>
            );
          })}
        </DialogContent>
      </Dialog>
    </div>
  );
}
