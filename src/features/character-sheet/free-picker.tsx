"use client";

import { kihoType } from "../catalog/kiho-details";
import { Plus, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  freeCostSchema,
  suggestedFreeCost,
  type FreeKind,
} from "@/rules-engine/progression/sheet-draft";
import { freeCatalogAction } from "./actions";
import { CatalogList } from "../catalog/catalog-list";
import { kinds, tileClass } from "../catalog/categories";
import styles from "./character-sheet.module.css";
import type { FreeOption } from "./free-catalog";
import type { useSheetEditor } from "./sheet-editor";

export function FreePicker({
  id,
  editor,
  known,
  kind,
}: {
  id: string;
  editor: ReturnType<typeof useSheetEditor>;
  known: Record<FreeKind, string[]>;
  kind?: FreeKind;
}) {
  const directCategory = kinds.find((entry) => entry.kind === kind);
  const label = directCategory ? `Ajout libre · ${directCategory.label}` : "Ajout libre";
  const group = useId();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"warning" | "category" | "catalog">("warning");
  const [category, setCategory] = useState<(typeof kinds)[number]>();
  const [options, setOptions] = useState<FreeOption[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [choice, setChoice] = useState("");
  const [customCost, setCustomCost] = useState<string>();
  function select(slug: string) {
    setChoice(slug);
    setCustomCost(undefined);
  }
  async function choose(next: (typeof kinds)[number]) {
    setStep("catalog");
    setCategory(next);
    select("");
    setOptions([]);
    setLoading(true);
    setFailed(false);
    try {
      setOptions(await freeCatalogAction(id, next.kind));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  const available = options.filter(
    (item) =>
      !known[item.kind].includes(item.kind === "spell" ? item.slug : item.id) &&
      !editor.freeAdditions.some((a) => a.kind === item.kind && a.id === item.id),
  );
  const selected = available.find((item) => item.slug === choice);
  const remainingXp = editor.preview?.remainingXp ?? 0;
  const amount =
    customCost ??
    (selected ? String(selected.kind === "tattoo" ? 0 : suggestedFreeCost(selected)) : "");
  const cost = freeCostSchema.safeParse(amount === "" ? undefined : Number(amount)).data;
  const affordable = cost !== undefined && cost <= remainingXp;
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        className={styles.actionButton}
        aria-haspopup="dialog"
        title={label}
        aria-label={label}
        disabled={editor.pending || loading}
        onClick={() => {
          setStep("warning");
          setOpen(true);
        }}
      >
        <Plus size={16} aria-hidden />{" "}
        <span className={kind ? undefined : styles.addText}>Ajout libre</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        {step === "catalog" && category ? (
          <DialogContent className="max-h-[90dvh] grid-rows-[auto_minmax(14rem,1fr)_auto] overflow-y-auto sm:max-w-2xl">
            <DialogHeader className="pr-6">
              <DialogTitle>{category.title}</DialogTitle>
              <DialogDescription>
                {remainingXp} XP disponibles · Choisissez une capacité et ajustez son coût avant
                d’enregistrer la fiche.
              </DialogDescription>
            </DialogHeader>
            {loading ? (
              <p role="status">Chargement…</p>
            ) : failed ? (
              <p role="alert">Catalogue indisponible. Revenez en arrière pour réessayer.</p>
            ) : (
              <CatalogList
                options={available.map((item) => ({
                  ...item,
                  subtitle: item.kind === "kiho" ? kihoType(item) : undefined,
                }))}
                control={(item) => (
                  <input
                    type="radio"
                    name={group}
                    value={item.slug}
                    checked={choice === item.slug}
                    className="size-4 shrink-0 accent-primary"
                    onChange={() => select(item.slug)}
                  />
                )}
              />
            )}
            <div className="grid gap-3">
              {selected && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <strong className="min-w-0 wrap-anywhere">{selected.name}</strong>
                  <label className="flex items-center gap-2 font-medium">
                    Coût en XP
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={remainingXp}
                      step={1}
                      required
                      className="w-24 rounded-lg border p-2 text-right tabular-nums"
                      value={amount}
                      aria-invalid={!affordable}
                      aria-describedby={group}
                      onChange={(event) => setCustomCost(event.target.value)}
                    />
                  </label>
                </div>
              )}
              <DialogFooter className="sm:items-center">
                <span
                  id={group}
                  role="status"
                  className={affordable || !selected ? "mr-auto" : "mr-auto text-destructive"}
                >
                  {!selected
                    ? "0 / 1"
                    : cost === undefined
                      ? "Saisissez un entier positif ou nul."
                      : affordable
                        ? `${remainingXp - cost} XP après l’achat`
                        : "XP insuffisants."}
                </span>
                <Button
                  variant="outline"
                  disabled={loading}
                  onClick={() => setStep(directCategory ? "warning" : "category")}
                >
                  Retour
                </Button>
                <Button
                  disabled={!selected || !affordable || editor.pending}
                  onClick={() => {
                    if (selected && affordable && editor.addFree({ ...selected, cost })) close();
                  }}
                >
                  Ajouter à la fiche
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        ) : step === "category" ? (
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader className="pr-6">
              <DialogTitle>Ajout libre</DialogTitle>
              <DialogDescription>
                Quelle capacité souhaitez-vous ajouter à la fiche ?
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              {kinds.map((entry) => (
                <button
                  key={entry.kind}
                  type="button"
                  className={tileClass}
                  onClick={() => choose(entry)}
                >
                  <entry.icon className="text-primary" aria-hidden />
                  {entry.label}
                </button>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                Annuler
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : (
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
            <DialogHeader className="pr-6">
              <DialogTitle className="flex items-center gap-2">
                <TriangleAlert aria-hidden className="shrink-0 text-amber-600" /> Ajout sans
                prérequis
              </DialogTitle>
              <DialogDescription className="mt-2 text-base leading-relaxed">
                Vous pouvez ajouter des sorts, des katas, des tatouages, des kiho ou des techniques
                normalement inaccessibles à votre personnage. Le rang, l’école et les autres
                prérequis ne sont pas vérifiés. Le coût proposé est modifiable. Les XP seront
                déduits à l’enregistrement de la fiche.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                Annuler
              </Button>
              <Button
                onClick={() => (directCategory ? choose(directCategory) : setStep("category"))}
              >
                Continuer
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
