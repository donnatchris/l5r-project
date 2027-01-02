"use client";

import { Check, CircleDot, Dices, Flame, Minus, Plus, RotateCcw, X } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { cinzel } from "@/app/fonts";
import { showToast } from "@/components/ui/sonner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  formatModifier,
  limitDice,
  diceNotationSchema,
  maxCustomDice,
  parseDicePool,
  rollDice,
  withVoidBonus,
  type DiceOptions,
  type DicePool,
} from "@/rules-engine/dice";

import {
  armorAdjustment,
  netWounds,
  masteryBenefits,
  type RollContext,
} from "@/rules-engine/masteries";
import styles from "./dice-roller.module.css";

export type DiceRollCost = {
  label: string;
  options: {
    id: string;
    label: string;
    remaining: number;
    spend: (useVoid: boolean) => Promise<{ error?: string }>;
  }[];
};

type DiceRollerProps = DiceOptions & {
  children?: ReactNode;
  combat?: boolean;
  skillRank?: number;
  hint?: string;
  contexts?: RollContext[];
  freeRaise?: boolean;
  tnIncrease?: number;
  armorMultiplier?: number;
  reduction?: number;
  afterCombatRoll?: () => void;
  label?: string;
  className?: string;
  cost?: DiceRollCost;
  modifier?: number;
  voidScoreBonus?: number;
  onRoll?: (total: number) => void;
} & (
    | { custom: true; pool?: never; choices?: never }
    | { custom?: never; pool: DicePool; choices?: never }
    | {
        custom?: never;
        pool?: never;
        choices: { label: string; pool: DicePool; modifier?: number }[];
      }
  );

export const SpendVoidContext = createContext<(() => Promise<{ error?: string }>) | null>(null);

type Result = ReturnType<typeof rollDice> & { usedVoid: boolean; spentCost?: string };

export function DiceRoller({
  pool,
  custom,
  hungryBlade,
  combat,
  skillRank,
  hint,
  contexts,
  freeRaise,
  tnIncrease = 0,
  armorMultiplier,
  reduction,
  explodeNines,
  afterCombatRoll,
  choices,
  children,
  explodeTens,
  rerollOnes,
  label,
  className,
  cost,
  modifier = 0,
  voidScoreBonus,
  onRoll,
}: DiceRollerProps) {
  const [selection, setSelection] = useState("");
  const choice = choices?.find((item) => item.label === selection);
  const activePool = custom ? "4g3" : (pool ?? choice?.pool);
  const [situation, setSituation] = useState("");
  const [lowerTn, setLowerTn] = useState(false);
  const [armor, setArmor] = useState("");
  const [target, setTarget] = useState("");
  const context = contexts?.find((c) => c.label === situation);
  const { freeRaises: raises, tnReduction } = masteryBenefits(
    skillRank ?? 0,
    context,
    lowerTn,
    freeRaise,
  );
  const adjustArmor = armorMultiplier !== undefined || context?.ignoreArmor;
  const tnChange =
    tnIncrease - tnReduction + armorAdjustment(armorMultiplier, Number(armor), context);
  const cappedRoll = combat || skillRank !== undefined || !!cost;
  const baseCounts = activePool ? parseDicePool(activePool) : null;
  if (baseCounts) {
    baseCounts.rolled += context?.rolled ?? 0;
    baseCounts.kept += context?.kept ?? 0;
  }
  modifier += (context?.modifier ?? 0) + (choice?.modifier ?? 0);
  const spendVoid = useContext(SpendVoidContext);
  const [useVoid, setUseVoid] = useState(false);
  const [costSelection, setCostSelection] = useState("");
  const costOption = cost?.options.find(
    ({ id, remaining }) => id === costSelection && remaining > 0,
  );
  const hasAvailableCost = cost?.options.some(({ remaining }) => remaining > 0);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const bonus = result?.usedVoid ?? (useVoid && !!spendVoid);

  const voidHint = voidScoreBonus
    ? `+${voidScoreBonus} à l’initiative pour l’escarmouche (p. 78).`
    : "+1g1 pour ce jet uniquement.";
  const base =
    cappedRoll && baseCounts ? limitDice(baseCounts.rolled, baseCounts.kept, modifier) : null;
  const baseNotation = base
    ? `${base.pool.rolled}g${base.pool.kept}${formatModifier(base.modifier)}`
    : baseCounts
      ? `${baseCounts.rolled}g${baseCounts.kept}${formatModifier(modifier)}`
      : "";
  const [editedNotation, setEditedNotation] = useState<string | null>(null);
  const inputNotation = editedNotation ?? baseNotation;
  const editing = inputNotation !== baseNotation;
  const edited = editing ? diceNotationSchema.safeParse(inputNotation).data : null;
  const selectedCounts = editing ? edited?.pool : baseCounts;
  const selectedModifier = edited?.modifier ?? modifier;
  // Keep the free-roll steppers in sync even while one of the counts is blank.
  const parts = custom ? /^(\d*)g(\d*)(.*)$/i.exec(inputNotation.trim()) : null;
  const fields = { rolled: parts?.[1] ?? "", kept: parts?.[2] ?? "" };
  const rawCounts =
    selectedCounts && bonus && !voidScoreBonus ? withVoidBonus(selectedCounts) : selectedCounts;
  const capped =
    cappedRoll && rawCounts ? limitDice(rawCounts.rolled, rawCounts.kept, selectedModifier) : null;
  const counts = capped?.pool ?? rawCounts;
  const adjustment = (capped?.modifier ?? selectedModifier) + (bonus ? (voidScoreBonus ?? 0) : 0);
  const notation = counts ? `${counts.rolled}g${counts.kept}${formatModifier(adjustment)}` : "";
  const triggerLabel = custom
    ? "Faire un jet libre"
    : ["Lancer", pool && baseNotation, label].filter(Boolean).join(" ");
  const [options, setOptions] = useState({ explodeTens, rerollOnes });
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    if (!rolling) return;
    const timer = window.setTimeout(() => setRolling(false), 800);
    return () => window.clearTimeout(timer);
  }, [rolling]);

  async function launch(settings: DiceOptions) {
    if (!counts || pending || rolling) return;
    if (result && (cost || result.usedVoid)) {
      setResult(null);
      return;
    }
    if (cost && !costOption) return;

    const spend = costOption ? () => costOption.spend(bonus) : bonus ? spendVoid : null;
    if (spend) {
      setPending(true);
      try {
        const { error } = await spend();
        if (error) {
          showToast(error, "error");
          return;
        }
        if (bonus) showToast(`Un point de Vide a été utilisé. ${voidHint}`, "success");
      } catch {
        showToast("Dépense non confirmée. Vérifiez vos ressources avant de réessayer.", "error");
        return;
      } finally {
        setPending(false);
        setUseVoid(false);
      }
    }
    const roll = rollDice(counts, { ...settings, hungryBlade, explodeNines, modifier: adjustment });
    setResult({
      ...roll,
      usedVoid: bonus,
      spentCost: costOption?.label,
    });
    onRoll?.(roll.total);
    setRolling(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function onOpenChange(open: boolean) {
    if (!open) {
      if (result) afterCombatRoll?.();
      setRolling(false);
      return;
    }
    const defaults = { explodeTens, rerollOnes };
    setUseVoid(false);
    setSelection("");
    setSituation("");
    setLowerTn(false);
    setTarget("");
    setArmor("");
    setEditedNotation(null);
    const firstOption = cost?.options[0];
    setCostSelection(firstOption && firstOption.remaining > 0 ? firstOption.id : "");
    setOptions(defaults);
    setResult(null);
  }

  return (
    <Dialog
      onOpenChange={(open, details) => {
        if (pending) details.cancel();
        else onOpenChange(open);
      }}
    >
      <DialogTrigger
        className={className ?? "cursor-pointer font-semibold text-primary underline"}
        aria-label={triggerLabel}
        title={triggerLabel}
      >
        {children ?? (pool ? baseNotation : "Choisir un jet")}
      </DialogTrigger>
      <DialogContent showCloseButton={false} className={styles.dialog}>
        <header className={styles.header}>
          <DialogClose disabled={pending} className={styles.close} aria-label="Fermer">
            <X size={18} aria-hidden="true" />
          </DialogClose>
          <DialogTitle className={`${styles.title} ${cinzel.className}`}>
            {[label ?? "Jet de dés", choice?.label].filter(Boolean).join(" · ")}
          </DialogTitle>
          <div className={styles.score} aria-live="polite">
            {result && !rolling ? (
              <>
                <span>Total</span> {result.total}
              </>
            ) : (
              notation || "—"
            )}
          </div>
          <DialogDescription className={styles.summary}>
            {counts ? (
              <>
                {result && !rolling && `${notation} · `}
                {counts.rolled} {counts.rolled === 1 ? "dé lancé" : "dés lancés"} · {counts.kept}{" "}
                {counts.kept === 1 ? "dé gardé" : "dés gardés"}
              </>
            ) : activePool ? (
              <span className={styles.error} role="alert">
                Jet invalide. Saisissez par exemple 4g2 ou 4g2+5, avec au moins autant de dés lancés
                que gardés.
              </span>
            ) : (
              "Choisissez le trait utilisé pour ce jet."
            )}
          </DialogDescription>
          {hint && <p className={styles.summary}>{hint}</p>}
          {(raises > 0 || tnChange !== 0 || context || target || lowerTn) && (
            <p className={styles.summary}>
              {[
                raises > 0 &&
                  (raises === 1 ? "1 Augmentation gratuite" : raises + " Augmentations gratuites"),
                context?.label,
                lowerTn && "Rang 10 · ND −5 inclus",
                target
                  ? "ND " + (Number(target) + tnChange)
                  : tnChange !== 0 && "ND" + formatModifier(tnChange),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </header>
        {!result && (
          <fieldset disabled={pending} className={styles.settings}>
            {cost && (
              <label className={styles.trait}>
                {cost.label}
                <select
                  disabled={!hasAvailableCost}
                  value={costOption?.id ?? ""}
                  onChange={(event) => setCostSelection(event.target.value)}
                >
                  <option value="" disabled>
                    {hasAvailableCost ? "Choisir une réserve" : "Aucune réserve disponible"}
                  </option>
                  {cost.options.map(({ id, label, remaining }) => (
                    <option key={id} value={id} disabled={remaining === 0}>
                      {label} · {remaining} {remaining === 1 ? "disponible" : "disponibles"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {choices && (
              <label className={styles.trait}>
                Trait
                <select
                  value={selection}
                  onChange={(event) => {
                    setSelection(event.target.value);
                    setEditedNotation(null);
                  }}
                >
                  <option value="" disabled>
                    Choisir un trait
                  </option>
                  {choices.map((item) => (
                    <option key={item.label}>{item.label}</option>
                  ))}
                </select>
              </label>
            )}
            {!!contexts?.length && (
              <label className={styles.trait}>
                Situation
                <select
                  value={situation}
                  onChange={(event) => {
                    setSituation(event.target.value);
                    setEditedNotation(null);
                  }}
                >
                  <option value="">Jet ordinaire</option>
                  {contexts.map((c) => (
                    <option key={c.label}>{c.label}</option>
                  ))}
                </select>
              </label>
            )}
            {skillRank === 10 && (
              <RollOption
                icon={Minus}
                title="Rang 10 · réduire le ND de 5"
                hint="Utilise l’Augmentation gratuite du rang 10 (p. 79 et 133)."
                checked={lowerTn}
                onChange={setLowerTn}
              />
            )}
            {adjustArmor && (
              <label className={styles.trait}>
                Bonus d’armure inclus dans le ND (×{context?.ignoreArmor ? 0 : armorMultiplier})
                <input
                  type="number"
                  min="0"
                  value={armor}
                  onChange={(e) => setArmor(e.target.validity.valid ? e.target.value : "")}
                />
              </label>
            )}
            {(skillRank === 10 || tnChange !== 0 || adjustArmor || target) && (
              <label className={styles.trait}>
                ND initial (facultatif)
                <input
                  type="number"
                  min="0"
                  value={target}
                  onChange={(e) => setTarget(e.target.validity.valid ? e.target.value : "")}
                />
              </label>
            )}
            {activePool && (
              <label className={styles.trait}>
                {custom ? "Jet libre" : `Jet pour ce lancer · base ${baseNotation}`}
                <input
                  value={inputNotation}
                  aria-invalid={!counts}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) => setEditedNotation(event.target.value)}
                />
              </label>
            )}
            {custom && (
              <div className={styles.quantities}>
                {(["rolled", "kept"] as const).map((field) => {
                  const name = field === "rolled" ? "Dés à lancer" : "Dés à garder";
                  const max =
                    field === "rolled"
                      ? maxCustomDice
                      : Math.min(maxCustomDice, Number(fields.rolled) || maxCustomDice);
                  const value = Number(fields[field]);
                  const change = (next: string) => {
                    const updated = { ...fields, [field]: next };
                    setEditedNotation(`${updated.rolled}g${updated.kept}${parts?.[3] ?? ""}`);
                  };
                  return (
                    <div key={field}>
                      <span>{name}</span>
                      <div className={styles.stepper}>
                        <button
                          type="button"
                          aria-label={`Réduire · ${name}`}
                          disabled={value <= 1}
                          onClick={() => change(String(value - 1))}
                        >
                          <Minus size={16} />
                        </button>
                        <input
                          type="number"
                          aria-label={name}
                          inputMode="numeric"
                          min={1}
                          max={max}
                          value={fields[field]}
                          onChange={(event) => change(event.target.value)}
                        />
                        <button
                          type="button"
                          aria-label={`Augmenter · ${name}`}
                          disabled={value >= max}
                          onClick={() => change(String(value + 1))}
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <RollOption
              icon={Flame}
              title={explodeNines ? "9 et 10 explosifs" : "10 explosifs"}
              hint={
                explodeNines
                  ? "Chaque 9 ou 10 ajoute un lancer."
                  : "Chaque 10 ajoute un nouveau lancer."
              }
              checked={options.explodeTens}
              onChange={(explodeTens) => setOptions({ ...options, explodeTens })}
            />
            <RollOption
              icon={RotateCcw}
              title="Relancer les 1"
              hint="Avec la spécialisation."
              checked={options.rerollOnes}
              onChange={(rerollOnes) => setOptions({ ...options, rerollOnes })}
            />
            {spendVoid && (
              <RollOption
                icon={CircleDot}
                title="Utiliser un point de Vide"
                hint={voidHint}
                checked={useVoid}
                onChange={setUseVoid}
              />
            )}
          </fieldset>
        )}
        <div role="status" aria-atomic="true">
          {rolling ? (
            <div className="grid min-h-40 place-content-center justify-items-center gap-3">
              <svg
                aria-hidden="true"
                viewBox="-50 -50 100 100"
                className="size-24 text-[#922f29] motion-safe:animate-[spin_800ms_cubic-bezier(.15,.6,.3,1)]"
              >
                <circle r="48" stroke="currentColor" fill="none" strokeWidth="2" />
                {Array.from({ length: 10 }, (_, i) => (
                  <path
                    key={i}
                    transform={`rotate(${i * 36})`}
                    d="M0 -7 Q-19 -31 0 -45 Q19 -31 0 -7"
                    fill={i === 0 ? "#e2bf83" : "currentColor"}
                  />
                ))}
                <circle r="6" fill="currentColor" />
              </svg>
              Lancer en cours…
            </div>
          ) : (
            result && (
              <div className={styles.results}>
                {result.spentCost && (
                  <p className={styles.spentCost}>Dépense · {result.spentCost}</p>
                )}
                <p className={styles.sum}>
                  {result.kept.map((die) => die.value).join(" + ")}
                  {formatModifier(adjustment)} = <strong>{result.total}</strong>
                </p>
                {reduction !== undefined && (
                  <p>
                    Après Réduction ({reduction}) · {netWounds(result.total, reduction)} Blessures
                  </p>
                )}
                <DiceGroup title="Dés gardés" dice={result.kept} />
                {result.discarded.length > 0 && (
                  <DiceGroup title="Dés écartés" dice={result.discarded} muted />
                )}
              </div>
            )
          )}
        </div>
        <footer className={styles.footer}>
          {custom && result && !result.usedVoid && !rolling ? (
            <button type="button" onClick={() => setResult(null)}>
              Modifier le jet
            </button>
          ) : (
            <DialogClose disabled={pending}>{result ? "Fermer" : "Annuler"}</DialogClose>
          )}
          {!(combat && result) && (
            <button
              type="button"
              className={styles.launch}
              disabled={pending || rolling || !counts || (!!cost && !result && !costOption)}
              onClick={() => launch(options)}
            >
              <Dices size={19} aria-hidden="true" />
              {pending
                ? "Dépense en cours…"
                : rolling
                  ? "Lancer en cours…"
                  : result
                    ? cost
                      ? "Préparer un nouveau jet"
                      : "Relancer"
                    : cost
                      ? "Dépenser et lancer"
                      : "Lancer les dés"}
            </button>
          )}
        </footer>
      </DialogContent>
    </Dialog>
  );
}

function RollOption({
  icon: Icon,
  title,
  hint,
  checked,
  onChange,
}: {
  icon: typeof Flame;
  title: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={styles.option}>
      <Icon size={20} aria-hidden="true" />
      <span>
        {title}
        <small>{hint}</small>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <Check size={16} strokeWidth={3} aria-hidden="true" />
    </label>
  );
}

function DiceGroup({
  title,
  dice,
  muted = false,
}: {
  title: string;
  dice: Result["kept"];
  muted?: boolean;
}) {
  return (
    <div className={styles.group} data-muted={muted}>
      <p>{title}</p>
      <ul className="flex flex-wrap justify-center gap-2">
        {dice.map(({ value, faces, rerolled }, index) => (
          <li key={index}>
            <strong className="text-lg">{value}</strong>
            {(rerolled || faces.length > 1) && (
              <span className="text-xs">
                {rerolled && "1 → "}
                {faces.join(" + ")}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
