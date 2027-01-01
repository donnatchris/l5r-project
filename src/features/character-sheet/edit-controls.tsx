"use client";

import { useId, useState, type ReactNode } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";

import { showToast } from "@/components/ui/sonner";
import type { Ring } from "@/generated/prisma/enums";
import { ringLabels } from "@/features/character-builder/components/fields";
import { skillEmphasisRule } from "@/rules-engine/creation/skill-rules";
import type { EmphasisChoice, Step } from "@/rules-engine/progression/sheet-draft";
import { canMarkSpellSlot } from "@/rules-engine/spell-rules";

import { changeSpellSlotAction, changeVoidPointsAction } from "./actions";
import styles from "./character-sheet.module.css";

export function AdjustmentInput({
  label,
  unit = "pts",
  adjust,
  disabled,
}: {
  label: string;
  unit?: "pts" | "XP";
  adjust: (points: number) => boolean;
  disabled: boolean;
}) {
  const [text, setText] = useState("");
  return (
    <label className="ml-2 inline-flex items-center gap-1 align-middle text-xs font-normal print:hidden">
      <input
        className="w-14 rounded border border-current/50 bg-transparent px-1 py-1 text-center text-sm"
        aria-label={`Gain ou perte en points · ${label}`}
        placeholder="±0"
        disabled={disabled}
        value={text}
        onChange={(event) => {
          const value = event.target.value;
          if (!/^[+-]?[0-9]*$/.test(value)) return;
          const points = value === "+" || value === "-" ? 0 : Number(value);
          if (adjust(points)) setText(value);
        }}
      />
      {unit}
    </label>
  );
}

export function Stepper({
  label,
  children,
  step,
  disabled,
}: {
  label: string;
  children: ReactNode;
  step?: (delta: Step) => void;
  disabled?: boolean;
}) {
  if (!step) return children;
  return (
    <div className={styles.stepper}>
      <span>{children}</span>
      <button
        type="button"
        aria-label={`Augmenter · ${label}`}
        disabled={disabled}
        onClick={() => step(1)}
      >
        <Plus size={11} strokeWidth={2.5} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={`Réduire · ${label}`}
        disabled={disabled}
        onClick={() => step(-1)}
      >
        <Minus size={11} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </div>
  );
}

export function VoidPoints({
  id,
  value,
  disabled,
}: {
  id: string;
  value: number | null;
  disabled: boolean;
}) {
  const [pending, setPending] = useState(false);
  async function adjust(delta: Step) {
    setPending(true);
    try {
      const result = await changeVoidPointsAction(id, delta);
      if (result.error) showToast(result.error, "error");
    } catch {
      showToast("Les points de Vide n’ont pas pu être modifiés. Réessayez.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <Stepper label="Points de Vide" disabled={disabled || pending} step={adjust}>
      {value ?? "—"}
    </Stepper>
  );
}

export function ResetSpellSlots({ id, disabled }: { id: string; disabled: boolean }) {
  const [pending, setPending] = useState(false);

  async function reset() {
    setPending(true);
    try {
      const result = await changeSpellSlotAction(id, "reset");
      if (result.error) showToast(result.error, "error");
      else showToast("Tous les emplacements de sorts sont à nouveau disponibles.", "success");
    } catch {
      showToast("Impossible de réinitialiser les emplacements de sorts. Réessayez.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.sectionActions}>
      <button
        type="button"
        className={styles.actionButton}
        disabled={disabled || pending}
        onClick={reset}
      >
        <RotateCcw size={16} aria-hidden />
        {pending ? "Réinitialisation…" : "Réinitialiser les emplacements de sorts"}
      </button>
    </div>
  );
}

export function spellSlotPositions(capacity: number | null, usedPositions: number[]) {
  return [
    ...Array.from({ length: capacity ?? 0 }, (_, index) => index + 1),
    ...usedPositions.filter((position) => position > (capacity ?? 0)),
  ];
}

export function SpellSlots({
  id,
  ring,
  capacity,
  usedPositions,
  disabled,
}: {
  id: string;
  ring: Ring;
  capacity: number | null;
  usedPositions: number[];
  disabled: boolean;
}) {
  const [pending, setPending] = useState(false);
  const positions = spellSlotPositions(capacity, usedPositions);

  async function change(position: number, used: boolean) {
    setPending(true);
    try {
      const result = await changeSpellSlotAction(id, { ring, position, used });
      if (result.error) showToast(result.error, "error");
    } catch {
      showToast("L’emplacement de sort n’a pas pu être modifié. Réessayez.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <fieldset className={styles.spellSlots} disabled={disabled || pending}>
      <legend>Emplacements de sorts</legend>
      <div className={styles.spellSlotControls}>
        <span aria-live="polite">
          {capacity === null
            ? "Capacité indisponible"
            : `${usedPositions.length}/${capacity} utilisés`}
        </span>
        {positions.map((position) => {
          const checked = usedPositions.includes(position);
          const excess = capacity !== null && position > capacity;
          const label = `Emplacement ${ringLabels[ring]} ${position}${excess ? " (hors capacité)" : ""}`;
          return (
            <label key={position} className={styles.spellSlotBox} title={label}>
              <input
                type="checkbox"
                aria-label={label}
                checked={checked}
                disabled={!checked && !canMarkSpellSlot(capacity, position, usedPositions.length)}
                onChange={(event) => change(position, event.target.checked)}
              />
            </label>
          );
        })}
      </div>
      {ring === "VOID" && (
        <p className={styles.spellSlotNote}>Réserve utilisable pour tous les éléments.</p>
      )}
    </fieldset>
  );
}

type PurchaseOption = { id: string; name: string };
type Purchase =
  | { kind: "buySkill"; choose: (id: string) => boolean }
  | {
      kind: "emphasis";
      skillName: string;
      allowCustom: boolean;
      choose: (choice: EmphasisChoice) => boolean;
    };
const customOption = "__custom__";

export function PurchaseControl({
  purchase,
  options,
  disabled,
}: {
  purchase: Purchase;
  options: readonly PurchaseOption[];
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState("");
  const formId = useId();
  const isSkill = purchase.kind === "buySkill";
  const label = isSkill ? "Acheter une compétence" : "Acheter une spécialisation";
  const accessibleLabel = isSkill ? label : `${label} · ${purchase.skillName}`;
  const allowCustom = !isSkill && purchase.allowCustom;

  return (
    <div className={styles.purchase}>
      <button
        type="button"
        className={isSkill ? styles.actionButton : styles.purchaseToggle}
        aria-label={accessibleLabel}
        aria-expanded={open}
        aria-controls={open ? formId : undefined}
        disabled={disabled}
        onClick={() => {
          if (options.length || allowCustom) {
            setOpen(!open);
          } else {
            showToast(
              isSkill
                ? "Toutes les compétences du catalogue sont acquises."
                : "Aucune autre spécialisation n’est disponible pour cette compétence.",
            );
          }
        }}
      >
        <Plus size={isSkill ? 16 : 13} aria-hidden="true" />
        {label}
      </button>
      {open && (
        <form
          id={formId}
          className={styles.purchaseForm}
          onSubmit={(event) => {
            event.preventDefault();
            const name = new FormData(event.currentTarget).get("customName");
            const accepted = isSkill
              ? purchase.choose(choice)
              : purchase.choose(
                  choice === customOption ? { name: String(name ?? "") } : { id: choice },
                );
            if (accepted) {
              setOpen(false);
              setChoice("");
            }
          }}
        >
          <label htmlFor={`${formId}-choice`}>{isSkill ? "Compétence" : "Spécialisation"}</label>
          <select
            id={`${formId}-choice`}
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
            disabled={disabled}
            required
          >
            <option value="">Choisir…</option>
            {options.map(({ id, name }) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
            {allowCustom && <option value={customOption}>Saisir une spécialisation</option>}
          </select>
          {choice === customOption && (
            <>
              <label htmlFor={`${formId}-name`}>Nom de la spécialisation</label>
              <input
                id={`${formId}-name`}
                name="customName"
                maxLength={100}
                disabled={disabled}
                required
              />
            </>
          )}
          <button type="submit" disabled={disabled}>
            {isSkill ? "Acheter au rang 1" : `Acheter · ${skillEmphasisRule.experienceCost} XP`}
          </button>
        </form>
      )}
    </div>
  );
}
