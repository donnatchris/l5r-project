import { Popover } from "@base-ui/react/popover";
import { Dices } from "lucide-react";
import { useRef, useState } from "react";
import { cinzel } from "@/app/fonts";
import { DiceRoller } from "@/components/dice-roller";
import { formatModifier } from "@/rules-engine/dice";
import {
  getInitiative,
  initiativeVoidBonus,
  type InitiativeInput,
} from "@/rules-engine/initiative";

import { setCurrentInitiativeAction } from "./actions";
import { currentInitiativeSchema } from "./schemas";
import styles from "./character-sheet.module.css";

export function InitiativePanel(
  input: InitiativeInput & { id: string; currentInitiative: number | null },
) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const version = useRef(0);

  async function save(value: string) {
    const request = ++version.current;
    setDraft(value);
    const score = currentInitiativeSchema.safeParse(value === "" ? null : Number(value));
    if (!score.success || (value !== "" && !/^-?\d+$/.test(value))) {
      setError("Saisissez un entier ou videz la case.");
      return;
    }
    setError("");
    try {
      const result = await setCurrentInitiativeAction(input.id, score.data);
      if (version.current !== request) return;
      if (result.error) setError(result.error);
      else setDraft(null);
    } catch {
      if (version.current === request) setError("Initiative non enregistrée. Réessayez.");
    }
  }

  const [selected, setSelected] = useState<string[]>([]);
  const { pool, modifier, options, details, reminders } = getInitiative(input, selected);
  const notation = `${pool.rolled}g${pool.kept}${formatModifier(modifier)}`;
  return (
    <div className={styles.initiative}>
      <Popover.Root>
        <Popover.Trigger
          className={`${styles.skillTrigger} text-sm font-medium`}
          aria-label="Initiative · Calcul et options"
          openOnHover
          delay={180}
          closeDelay={120}
        >
          <span className={styles.skillLabel}>
            {options.some(({ id }) => selected.includes(id)) && (
              <span className={styles.activeInitiativeOption} aria-hidden="true">
                ●
              </span>
            )}
            <span>Initiative</span>
          </span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            className={styles.skillPositioner}
            side="top"
            align="start"
            sideOffset={8}
            collisionPadding={12}
          >
            <Popover.Popup className={styles.skillPopup}>
              <Popover.Title className={cinzel.className}>Initiative · {notation}</Popover.Title>
              <Popover.Description>{details.join(" · ")}</Popover.Description>
              <p>Lancez une fois à votre entrée dans l’escarmouche.</p>
              {options.map(({ id, label }) => (
                <label key={id} className="mt-2 flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.includes(id)}
                    onChange={() =>
                      setSelected((current) =>
                        current.includes(id)
                          ? current.filter((key) => key !== id)
                          : [...current, id],
                      )
                    }
                  />
                  {label}
                </label>
              ))}
              {reminders.map((note) => (
                <p key={note} className="mt-2 text-sm">
                  {note}
                </p>
              ))}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <span className={styles.printScore}>{draft ?? input.currentInitiative}</span>
      <input
        aria-label="Initiative actuelle"
        className={styles.initiativeScore}
        type="text"
        inputMode="numeric"
        value={draft ?? input.currentInitiative ?? ""}
        aria-invalid={!!error}
        onChange={(event) => {
          version.current++;
          setError("");
          setDraft(event.target.value);
        }}
        onBlur={(event) => {
          if (draft !== null) void save(event.currentTarget.value.trim());
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
      <DiceRoller
        onRoll={(total) => void save(String(total))}
        pool={pool}
        modifier={modifier}
        voidScoreBonus={initiativeVoidBonus}
        label="Initiative"
        explodeTens
        rerollOnes={false}
        allowChoice
        className={`${styles.roll} ${styles.initiativeRoll}`}
      >
        {notation}
        <Dices size={17} aria-hidden="true" />
      </DiceRoller>
      {error && (
        <p role="alert" className="basis-full text-right text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
