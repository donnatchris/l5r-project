import { useState, type ReactNode } from "react";
import { Dices } from "lucide-react";
import { DiceRoller, SpendVoidContext } from "@/components/dice-roller";
import {
  actionDamage,
  selectEffect,
  tailAttack,
  type CombatAction,
  type CombatEffect,
  type DirectAction,
  type CombatTraining,
} from "@/rules-engine/combat-actions";
import type { CombatStats } from "@/rules-engine/equipment";
import { SheetPopover } from "./sheet-help";
import styles from "./equipment.module.css";
import sheet from "./character-sheet.module.css";

export function Rule({ action, children }: { action: CombatAction; children?: ReactNode }) {
  return (
    <div className={styles.combatRule}>
      <SheetPopover
        modal
        title={action.name}
        label={
          <span className={sheet.skillLabel}>
            <span>{action.name}</span>
          </span>
        }
        popupClassName={styles.rule}
      >
        <p>{action.description}</p>
        <small>
          {action.book}, p. {action.page}
          {action.endPage && "–" + action.endPage}
        </small>
      </SheetPopover>
      {children}
      {action.frequency && <small>{action.frequency}</small>}
    </div>
  );
}
export function Amount({
  label,
  value,
  set,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
}) {
  return (
    <label>
      {label}{" "}
      <input
        type="number"
        min={0}
        step={1}
        value={value || ""}
        placeholder="0"
        onChange={(event) => {
          const n = Number(event.target.value);
          if (Number.isSafeInteger(n) && n >= 0 && n <= 100) set(n);
        }}
      />
    </label>
  );
}
export function EffectControls({
  effects,
  selected,
  set,
  values = {},
  setValue,
  automatic = [],
  mounted,
  training,
  cast,
}: {
  effects: CombatEffect[];
  selected: string[];
  set: (s: string[]) => void;
  values?: Record<string, number>;
  setValue?: (id: string, n: number) => void;
  automatic?: string[];
  mounted?: boolean;
  training: CombatTraining;
  cast?: (id: string) => ReactNode;
}) {
  return effects.map((e) => {
    const checked = selected.includes(e.id);
    const tattoo = e.id.includes("-tattoo-");
    const alternate =
      e.special === "jigoku"
        ? "Perdu"
        : e.special === "riding" && mounted
          ? "Aux dégâts"
          : e.special === "burning"
            ? "Cible montée ou plus grande"
            : e.special === "keepStrength"
              ? "Cible à terre"
              : null;
    const input =
      e.special === "wounds"
        ? "Malus de blessure adverse"
        : e.special === "jigoku" || e.special === "taintDice" || e.special === "taintBonus"
          ? "Votre Souillure"
          : e.special === "higherHonor" || e.special === "honorGap"
            ? "Honneur adverse"
            : null;
    const manual =
      !e.special &&
      !e.attack &&
      !e.attackRolled &&
      !e.damageBonus &&
      !e.damageRolled &&
      !e.damageKept &&
      !e.ignore;
    function toggle(id: string, label: string) {
      return (
        <label>
          <input
            type="checkbox"
            checked={selected.includes(id)}
            aria-label={label + " · " + e.name}
            onChange={(event) => {
              set(selectEffect(e, effects, selected, id, event.target.checked));
            }}
          />{" "}
          {label}
        </label>
      );
    }
    return (
      <Rule key={e.id} action={e}>
        {tattoo && !training.activeTattoos.includes(e.id) ? (
          <small>Tatouage inactif</small>
        ) : automatic.includes(e.id) ? (
          <small>Inclus</small>
        ) : e.special === "ambush" ? (
          <select
            aria-label={e.name}
            value={!checked ? "" : selected.includes(e.id + ":alternate") ? "condition" : "ambush"}
            onChange={(event) => {
              const choice = event.target.value;
              const next = selectEffect(e, effects, selected, e.id, choice !== "");
              set(choice === "condition" ? [...next, e.id + ":alternate"] : next);
            }}
          >
            <option value="">Sans bonus</option>
            <option value="ambush">Embuscade · rang entier</option>
            <option value="condition">Cible affectée par un état · demi-rang</option>
          </select>
        ) : manual ? (
          <small>À résoudre à la table</small>
        ) : (
          toggle(
            e.id,
            e.kind === "variant"
              ? "Variante"
              : e.target === "spell"
                ? "Cible souillée"
                : "Appliquer",
          )
        )}
        {checked && alternate && toggle(e.id + ":alternate", alternate)}
        {checked && input && setValue && (
          <Amount label={input} value={values[e.id]} set={(n) => setValue(e.id, n)} />
        )}
        {e.id.includes("-spell-") && cast?.(e.id)}
      </Rule>
    );
  });
}

export function Damage({
  action,
  training,
  option,
  extra,
  damageRaises,
  selected,
}: {
  action: DirectAction;
  training: CombatTraining;
  option?: string;
  extra?: number;
  damageRaises?: number;
  selected?: string[];
}) {
  const damage = actionDamage(action, training, option, extra, selected, damageRaises);
  if (!damage)
    return <>{action.damage === "targetAir" ? "Renseignez l’Air de la cible" : "Rang manquant"}</>;
  if (!damage.pool)
    return (
      <>
        {damage.fixed === undefined
          ? "Rang manquant"
          : damage.fixed + (damage.fixed === 1 ? " Blessure" : " Blessures")}
      </>
    );
  return (
    <SpendVoidContext value={null}>
      <DiceRoller
        combat
        pool={damage.pool}
        modifier={damage.modifier}
        label={action.name + " · Dégâts"}
        explodeTens
        rerollOnes={false}
        className={sheet.roll}
      >
        <Dices size={15} />
        {damage.notation}
      </DiceRoller>
    </SpendVoidContext>
  );
}

export function ActionRow({
  action: a,
  stats,
  training,
  cast,
}: {
  action: DirectAction;
  stats: CombatStats;
  training: CombatTraining;
  cast: (id: string) => ReactNode;
}) {
  const [option, choose] = useState("");
  const [extra, setExtra] = useState(0);
  const [damageRaises, setDamageRaises] = useState(0);
  const [selected, set] = useState<string[]>([]);
  const options = "options" in a && a.options;
  const effects = training.actions.filter(
    (e): e is CombatEffect => "target" in e && e.target === "spell",
  );
  const tail =
    a.damage === "tail" ? tailAttack(stats.attributes.AGILITY, training.castingRank) : null;
  const inactive = a.id.includes("-tattoo-") && !training.activeTattoos.includes(a.id);
  const spell = a.kind === "spell";
  const label =
    a.damage === "targetAir"
      ? "Air de la cible"
      : a.damage === "earth"
        ? "Cibles supplémentaires"
        : a.damage === "air" && training.schoolRanks[a.schoolId ?? ""]
          ? "Emplacements dépensés manuellement (max. " +
            training.schoolRanks[a.schoolId ?? ""] +
            ")"
          : null;
  return (
    <tbody>
      <tr>
        <th scope="row">
          <Rule action={a} />
        </th>
        <td colSpan={3}>
          {a.kind === "spell"
            ? "Incantation"
            : a.kind === "kiho"
              ? "Kiho"
              : a.schoolId
                ? "Technique"
                : "Tatouage"}{" "}
          {options && (
            <select
              aria-label={"Dégâts de " + a.name}
              value={option}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Effet de base</option>
              {Object.keys(options).map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          )}
          {label && <Amount label={label} value={extra} set={setExtra} />}
          {a.damage === "targetAir" && (
            <Amount label="Augmentations de dégâts" value={damageRaises} set={setDamageRaises} />
          )}
          {inactive && "Tatouage inactif · activer dans Tatouages"}
        </td>
        <td>
          {spell ? cast(a.id) : a.kind === "kiho" ? "Effet automatique" : "Action complexe"}
          {tail && (
            <DiceRoller
              combat
              className={sheet.roll}
              label={a.name + " · Attaque"}
              pool={tail.pool}
              explodeTens
              rerollOnes={false}
            >
              Attaque {tail.notation}
            </DiceRoller>
          )}
        </td>
        <td className={styles.damageRoll}>
          {!inactive && (
            <Damage
              action={a}
              training={training}
              option={option}
              extra={extra}
              damageRaises={damageRaises}
              selected={selected}
            />
          )}
        </td>
      </tr>
      {spell && a.damage !== "bleeding" && a.damage !== "ward" && effects.length > 0 && (
        <tr className={styles.options}>
          <td colSpan={6}>
            <div className={styles.actions}>
              <EffectControls training={training} effects={effects} selected={selected} set={set} />
            </div>
          </td>
        </tr>
      )}
    </tbody>
  );
}
