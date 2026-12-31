"use client";

import { kihoDetails } from "./kiho-picker";
import { BookOpen, Plus, ScrollText, Swords, TriangleAlert } from "lucide-react";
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
import { ringLabels } from "@/features/character-builder/components/fields";
import {
  freeCostSchema,
  suggestedFreeCost,
  type FreeKind,
} from "@/rules-engine/progression/sheet-draft";
import { freeCatalogAction } from "./actions";
import { SpellChoices } from "./spell-choices";
import { normalizeSearch } from "./spell-order";
import { compareByRank, rankHeading } from "./acquisition-order";
import { AcquisitionCard } from "./acquisition-picker";
import styles from "./character-sheet.module.css";
import type { FreeOption } from "./free-catalog";
import type { useSheetEditor } from "./sheet-editor";

const kinds = [
  { kind: "spell", label: "Sort", icon: ScrollText, title: "Choisir un sort" },
  { kind: "kiho", label: "Kiho", icon: BookOpen, title: "Choisir un kiho" },
  { kind: "kata", label: "Kata", icon: Swords, title: "Choisir un kata" },
  { kind: "technique", label: "Technique", icon: BookOpen, title: "Choisir une technique" },
] as const;

function details(item: Exclude<FreeOption, { kind: "spell" }>) {
  if (item.kind === "kiho") return kihoDetails(item);
  if (item.kind === "technique") return item.schoolName + (item.rank ? " · Rang " + item.rank : "");
  return ringLabels[item.ring] + " · Maîtrise " + item.masteryLevel;
}

export function FreePicker({
  id,
  editor,
  known,
}: {
  id: string;
  editor: ReturnType<typeof useSheetEditor>;
  known: Record<FreeKind, string[]>;
}) {
  const group = useId();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"warning" | "category" | "catalog">("warning");
  const [category, setCategory] = useState<(typeof kinds)[number]>();
  const [options, setOptions] = useState<FreeOption[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState("");
  const [customCost, setCustomCost] = useState<string>();
  function select(slug: string) {
    setChoice(slug);
    setCustomCost(undefined);
  }
  async function choose(next: (typeof kinds)[number]) {
    setStep("catalog");
    setCategory(next);
    setQuery("");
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
  const amount = customCost ?? (selected ? String(suggestedFreeCost(selected)) : "");
  const cost = freeCostSchema.safeParse(amount === "" ? undefined : Number(amount)).data;
  const affordable = cost !== undefined && cost <= remainingXp;
  const search = normalizeSearch(query.trim());
  const visible = available
    .filter((item) => item.kind !== "spell")
    .filter((item) => normalizeSearch(item.name + " " + details(item)).includes(search))
    .sort(compareByRank);
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        className={styles.actionButton}
        aria-haspopup="dialog"
        title="Ajout libre"
        disabled={editor.pending || loading}
        onClick={() => {
          setStep("warning");
          setOpen(true);
        }}
      >
        <Plus size={16} aria-hidden /> <span className={styles.addText}>Ajout libre</span>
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
            ) : category.kind === "spell" ? (
              <SpellChoices
                options={available.filter((item) => item.kind === "spell")}
                single
                limit={1}
                selected={choice ? [choice] : []}
                onChange={([slug]) => select(slug)}
              />
            ) : (
              <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
                <input
                  type="search"
                  aria-label="Rechercher dans le catalogue"
                  className="rounded-lg border p-2"
                  placeholder={
                    category.kind === "technique"
                      ? "Nom, école ou rang"
                      : "Nom, élément ou maîtrise"
                  }
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                <div className="-m-1 grid content-start gap-3 overflow-y-auto p-1">
                  {!visible.length && (
                    <p role="status">{search ? "Aucun résultat." : "Aucune entrée à ajouter."}</p>
                  )}
                  {visible.map((item, index) => (
                    <AcquisitionCard
                      key={item.id}
                      heading={rankHeading(item, visible[index - 1])}
                      option={item}
                      details={<strong>{details(item)}</strong>}
                    >
                      <input
                        type="radio"
                        name={group}
                        value={item.slug}
                        checked={choice === item.slug}
                        className="size-4 shrink-0 accent-primary"
                        onChange={() => select(item.slug)}
                      />
                    </AcquisitionCard>
                  ))}
                </div>
              </div>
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
                <Button variant="outline" disabled={loading} onClick={() => setStep("category")}>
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
                  className="flex cursor-pointer items-center justify-center gap-3 rounded-lg border p-5 font-serif text-xl hover:border-primary hover:bg-primary/5 focus-visible:ring-2 sm:flex-col"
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
                Vous pouvez ajouter des sorts, des katas, des kiho ou des techniques normalement
                inaccessibles à votre personnage. Le rang, l’école et les autres prérequis ne sont
                pas vérifiés. Le coût proposé est modifiable. Les XP seront déduits à
                l’enregistrement de la fiche.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                Annuler
              </Button>
              <Button onClick={() => setStep("category")}>Continuer</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
