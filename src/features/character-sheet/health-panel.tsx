"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { HeartPulse, MoonStar, Settings } from "lucide-react";
import { showToast } from "@/components/ui/sonner";
import { cinzel } from "@/app/fonts";
import { SourcebooksField } from "@/components/sourcebooks-field";
import type { SourcebookOption } from "@/rules-engine/sourcebooks";
import { FreeAdditionsField } from "@/components/free-additions-field";
import { WoundOptions } from "@/components/wound-options";
import {
  defaultWoundMultiplier,
  getHealth,
  healthChangeSchema,
  nightRecovery,
  woundMultiplierSchema,
} from "@/rules-engine/wounds";
import styles from "./character-sheet.module.css";
import { changeHealthAction } from "./actions";

type HealthProps = {
  id: string;
  earth: number;
  stamina: number;
  insightRank: number;
  traits: string[];
  wounds: number;
  override: number | null;
  campaign?: number;
  disabled: boolean;
};

const control =
  "rounded border border-[var(--line)] bg-[var(--action-paper)] px-3 py-2 disabled:opacity-50";
const button =
  "cursor-pointer rounded bg-[var(--clan-ink)] px-4 py-2 text-white disabled:opacity-50";

function useHealthForm(id: string, close?: () => void) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = data.get("multiplier");
    const parsed = healthChangeSchema.safeParse(
      value === null
        ? { lost: Number(data.get("lost")), healed: Number(data.get("healed")) }
        : {
            woundMultiplier: value === "" ? null : Number(value),
            allowOptionalKihos: data.has("allowOptionalKihos"),
            allowedSourcebookIds: data.getAll("allowedSourcebookIds"),
            allowFreeAdditions: data.has("allowFreeAdditions"),
          },
    );
    if (!parsed.success)
      return setError(
        value === null
          ? "Saisissez une variation de PV en nombres entiers."
          : "Sélectionnez au moins une source et un niveau d’héroïsme valide.",
      );
    setError("");
    start(async () => {
      try {
        const result = await changeHealthAction(id, parsed.data);
        if (result.error) return setError(result.error);
        if (result.notice) showToast(result.notice, "success");
        if (value === null) form.reset();
        else close?.();
      } catch {
        setError("Échec de l’enregistrement. Vérifiez la fiche avant de réessayer.");
      }
    });
  }
  return { submit, pending, error, setError };
}

export function SheetSettings({
  sourcebooks,
  allowedSourcebookIds,
  allowOptionalKihos,
  allowFreeAdditions,
  id,
  override,
  campaign,
  disabled,
}: Pick<HealthProps, "id" | "override" | "campaign" | "disabled"> & {
  allowOptionalKihos: boolean;
  allowFreeAdditions: boolean;
  sourcebooks: SourcebookOption[];
  allowedSourcebookIds: string[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { submit, pending, error, setError } = useHealthForm(id, () => dialog.current?.close());
  return (
    <>
      <button
        type="button"
        className={styles.actionButton + " min-w-11"}
        aria-label="Configuration"
        title="Configuration"
        aria-haspopup="dialog"
        disabled={disabled || pending}
        onClick={() => {
          setError("");
          dialog.current?.querySelector("form")?.reset();
          dialog.current?.showModal();
        }}
      >
        <Settings size={19} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="health-config-title"
        className="m-auto max-h-[90dvh] w-md max-w-[92vw] overflow-y-auto rounded-lg bg-[var(--paper)] p-5 text-[var(--ink)] shadow-xl backdrop:bg-black/50"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <form
          key={`${allowedSourcebookIds.join(",")}-${override}-${allowOptionalKihos}-${allowFreeAdditions}`}
          onSubmit={submit}
          className="grid gap-4"
        >
          <h2 id="health-config-title" className={cinzel.className + " text-lg"}>
            Configuration
          </h2>
          <p className="text-sm">
            Validez ces réglages avec le MJ selon ce qu’il autorise dans sa campagne.
          </p>
          <label className="grid gap-1">
            Héroïsme · PV par niveau après Indemne
            <select
              className={control}
              name="multiplier"
              disabled={pending || disabled}
              defaultValue={override ?? (campaign ? "" : defaultWoundMultiplier)}
            >
              <WoundOptions inherit={campaign} />
            </select>
          </label>
          <small>Ce réglage concerne uniquement cette fiche. Les PV perdus sont conservés.</small>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 accent-primary"
              name="allowOptionalKihos"
              defaultChecked={allowOptionalKihos}
              disabled={pending || disabled}
            />{" "}
            Autoriser les kiho hors Confrérie (autres moines, shugenja et ninjas mystiques avec
            accord du MJ)
          </label>
          <FreeAdditionsField
            name="allowFreeAdditions"
            defaultChecked={allowFreeAdditions}
            disabled={pending || disabled}
          />
          <SourcebooksField
            books={sourcebooks}
            selected={allowedSourcebookIds}
            disabled={disabled || pending}
          />
          {error && (
            <p role="alert" className="text-[var(--lacquer)]">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className={control}
              disabled={pending}
              onClick={() => dialog.current?.close()}
            >
              Annuler
            </button>
            <button disabled={pending || disabled} className={button}>
              Enregistrer
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function HealthPanel({
  id,
  earth,
  stamina,
  insightRank,
  traits,
  wounds,
  override,
  campaign,
  disabled,
}: HealthProps) {
  const { submit, pending, error } = useHealthForm(id);
  const multiplier = woundMultiplierSchema.parse(override ?? campaign ?? defaultWoundMultiplier);
  const health = getHealth(earth, multiplier, wounds, traits);
  const { maxWounds } = health;
  const { levels, current, remaining, effectiveEarth, modifiers } =
    wounds > maxWounds ? getHealth(earth, multiplier, maxWounds, traits) : health;
  const recovery = nightRecovery(stamina, insightRank, traits);
  return (
    <section aria-labelledby="health-title" className={styles.health}>
      <h3
        id="health-title"
        className="mb-2 flex items-center gap-2 font-semibold text-[var(--clan-ink)] print:hidden"
      >
        <HeartPulse size={16} aria-hidden="true" /> Blessures
      </h3>
      <div role="status" className={styles.healthStatus}>
        <strong className="text-xl text-[var(--lacquer)]">{current?.name ?? "Mort"}</strong>
        <b>
          {remaining} / {maxWounds} PV restants
        </b>
        {current?.penalty != null && <span>ND +{current.penalty}</span>}
        <span className={styles.lostHealth}>{maxWounds - remaining} PV perdus</span>
        <span>
          Terre {effectiveEarth} × {multiplier}
        </span>
      </div>
      <form
        onSubmit={submit}
        className="my-2 flex flex-wrap items-end gap-3 max-sm:grid max-sm:grid-cols-2 print:hidden"
      >
        {(["lost", "healed"] as const).map((key) => (
          <label key={key} className="grid gap-1">
            {key === "lost" ? "PV perdus" : "PV récupérés"}
            <input
              className={control + " w-full min-w-0 max-sm:text-base sm:w-28"}
              type="number"
              inputMode="numeric"
              min={0}
              max={2147483647}
              placeholder="0"
              name={key}
              disabled={pending || disabled}
            />
          </label>
        ))}
        <button className={button + " col-span-full"} disabled={pending || disabled}>
          {pending ? "Enregistrement…" : "Appliquer"}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-[var(--lacquer)]">
          {error}
        </p>
      )}
      <table aria-label="Niveaux de blessures" className="w-full text-left">
        <thead className="bg-[var(--clan-ink)] text-white print:bg-transparent print:text-black">
          <tr>
            <th>Niveau</th>
            <th className="text-center">
              PV<span className="max-sm:sr-only"> restants / max.</span>
            </th>
            <th>Effets</th>
          </tr>
        </thead>
        <tbody>
          {levels.map((level) => (
            <tr
              key={level.name}
              aria-current={current === level || undefined}
              className="border-b border-[var(--line)] aria-[current=true]:bg-[var(--clan-wash)] aria-[current=true]:font-bold"
            >
              <th scope="row" className="text-left">
                {current === level && "◆ "}
                {level.name}
              </th>
              <td className="text-center">
                {level.remaining}/{level.capacity}
              </td>
              <td>
                {level.penalty !== null && (
                  <span className="whitespace-nowrap">ND +{level.penalty}</span>
                )}
                {level.penalty !== null && level.restriction && " · "}
                {level.restriction}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[var(--muted-ink)]">Les malus de ND concernent tous les jets.</p>
      {modifiers.length > 0 && (
        <p className="mt-1 text-[var(--muted-ink)]">{modifiers.join(" · ")}</p>
      )}
      <form
        onSubmit={submit}
        className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--line)] bg-[var(--action-paper)] px-3 py-2 print:mt-0 print:border-0 print:bg-transparent print:p-0"
      >
        <span className="flex items-baseline gap-2">
          <strong className="text-lg whitespace-nowrap text-[var(--clan-ink)] tabular-nums print:text-inherit">
            +{recovery} PV
          </strong>
          par nuit de repos
        </span>
        <input type="hidden" name="healed" value={recovery} />
        <button
          type="submit"
          className={
            button +
            " inline-flex items-center justify-center gap-2 font-semibold transition-colors enabled:hover:bg-[var(--lacquer)] disabled:cursor-default max-sm:min-h-11 max-sm:w-full print:hidden"
          }
          disabled={pending || disabled || remaining === maxWounds}
        >
          <MoonStar size={16} aria-hidden="true" />
          Nuit de repos
        </button>
      </form>
    </section>
  );
}
