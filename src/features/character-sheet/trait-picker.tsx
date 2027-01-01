"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { sheetTraitOptionsAction } from "@/features/character-progression/actions";
import { TraitAcquisitionForm } from "@/features/character-progression/trait-form";
import { hasTraitPriceOptions } from "@/rules-engine/creation/catalog-rules";
import type { useSheetEditor } from "./sheet-editor";
import styles from "./character-sheet.module.css";

type Options = Awaited<ReturnType<typeof sheetTraitOptionsAction>>;

export function TraitPicker({
  id,
  editor,
}: {
  id: string;
  editor: ReturnType<typeof useSheetEditor>;
}) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<Options>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const preview = editor.preview;
  if (!preview) return null;
  const { campaign, remainingXp } = preview;

  async function show() {
    setOpen(true);
    if (options) return;
    setLoading(true);
    setFailed(false);
    try {
      setOptions(await sheetTraitOptionsAction(id));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      {campaign.entries.map(({ trait, acquisition, cost }, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2 text-sm">
          <span>
            {trait.name} · {cost} XP · Brouillon
          </span>
          <button
            type="button"
            className="cursor-pointer underline underline-offset-4"
            disabled={editor.pending}
            aria-label={`Retirer ${trait.name} du brouillon`}
            onClick={() => editor.removeTrait(index)}
          >
            Retirer
          </button>
          {acquisition.note && (
            <small className="basis-full wrap-anywhere">{acquisition.note}</small>
          )}
        </div>
      ))}
      <button
        type="button"
        className={styles.actionButton}
        disabled={editor.pending || loading}
        aria-haspopup="dialog"
        onClick={show}
      >
        <Plus size={16} aria-hidden />
        Ajouter un avantage ou un désavantage
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="pr-6">
            <DialogTitle>Ajouter un avantage ou un désavantage</DialogTitle>
            <DialogDescription>
              Votre choix sera enregistré avec les autres modifications de la fiche.
            </DialogDescription>
          </DialogHeader>
          {loading && <p role="status">Chargement du catalogue…</p>}
          {failed && <p role="alert">Impossible de charger le catalogue. Réessayez.</p>}
          {open && options && (
            <>
              {options.pending && (
                <p>
                  Formation en attente · {options.pending.targetSchool.name} · Rang de Réputation
                  requis · {options.pending.nextInsightRank}
                </p>
              )}
              <TraitAcquisitionForm
                id={id}
                traits={options.traits.filter(
                  ({ slug, pricing }) =>
                    slug !== "different-school" &&
                    (slug !== "multiple-schools" ||
                      (!campaign.transition && options.schools.length > 0)) &&
                    hasTraitPriceOptions(pricing, options.context),
                )}
                skills={options.skills}
                affiliations={options.affiliations}
                schools={options.schools}
                availableXp={remainingXp}
                priceContext={{ ...options.context, statusRank: campaign.statusRank }}
                schoolSkillSlugs={options.context.schoolSkillSlugs ?? []}
                betrothed={campaign.betrothed}
                onAdd={(acquisition) => {
                  const issues = editor.addTrait(options, acquisition);
                  if (!issues.length) setOpen(false);
                  return issues;
                }}
              />
            </>
          )}
          <Button className="justify-self-end" variant="outline" onClick={() => setOpen(false)}>
            Annuler
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
