"use client";

import { Plus } from "lucide-react";
import { Activity, useId, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { sheetTraitOptionsAction } from "@/features/character-progression/actions";
import { TraitAcquisitionForm } from "@/features/character-progression/trait-form";
import { hasTraitPriceOptions } from "@/rules-engine/creation/catalog-rules";
import type { useSheetEditor } from "./sheet-editor";
import { traitSubtitle } from "../catalog/catalog-order";
import { AcquisitionSelection } from "./acquisition-picker";
import type { CampaignTrait } from "@/rules-engine/progression/trait-acquisition";
import styles from "./character-sheet.module.css";

type Options = Awaited<ReturnType<typeof sheetTraitOptionsAction>>;

export function TraitPicker({
  id,
  editor,
}: {
  id: string;
  editor: ReturnType<typeof useSheetEditor>;
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<CampaignTrait["kind"]>("ADVANTAGE");
  const [selected, setSelected] = useState<CampaignTrait>();
  const [options, setOptions] = useState<Options>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const preview = editor.preview;
  if (!preview) return null;
  const { campaign, remainingXp } = preview;

  async function show(next: CampaignTrait["kind"]) {
    setKind(next);
    setSelected(undefined);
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
      <div className="flex flex-wrap gap-2">
        {(["ADVANTAGE", "DISADVANTAGE"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={styles.actionButton}
            disabled={editor.pending || loading}
            aria-haspopup="dialog"
            onClick={() => show(value)}
          >
            <Plus size={16} aria-hidden />
            {value === "ADVANTAGE" ? "Ajouter un avantage" : "Ajouter un désavantage"}
          </button>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
          <DialogHeader className="pr-6">
            <DialogTitle>
              {selected?.name ??
                (kind === "ADVANTAGE" ? "Ajouter un avantage" : "Ajouter un désavantage")}
            </DialogTitle>
            <DialogDescription>
              {remainingXp} XP disponibles{selected && " · " + traitSubtitle(selected)}
            </DialogDescription>
            {options?.pending && (
              <p>
                Formation en attente · {options.pending.targetSchool.name} · Rang de Réputation
                requis · {options.pending.nextInsightRank}
              </p>
            )}
          </DialogHeader>
          {loading && <p role="status">Chargement du catalogue…</p>}
          {failed && <p role="alert">Impossible de charger le catalogue. Réessayez.</p>}
          {open && options && (
            <>
              <Activity mode={selected ? "hidden" : "visible"}>
                <AcquisitionSelection
                  options={options.traits
                    .filter(
                      (trait) =>
                        trait.kind === kind &&
                        trait.slug !== "different-school" &&
                        (trait.slug !== "multiple-schools" ||
                          (!campaign.transition && options.schools.length > 0)) &&
                        hasTraitPriceOptions(trait.pricing, options.context),
                    )
                    .map((trait) => ({ ...trait, subtitle: traitSubtitle(trait) }))}
                  pending={editor.pending}
                  confirm="Continuer"
                  onConfirm={setSelected}
                  close={() => setOpen(false)}
                />
              </Activity>
              {selected && (
                <>
                  <div className="-m-1 overflow-y-auto p-1">
                    <TraitAcquisitionForm
                      id={id}
                      traits={options.traits}
                      selectedTrait={selected}
                      formId={formId}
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
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setSelected(undefined)}>
                      Retour à la liste
                    </Button>
                    <Button form={formId} type="submit" disabled={editor.pending}>
                      Ajouter au brouillon
                    </Button>
                  </DialogFooter>
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
