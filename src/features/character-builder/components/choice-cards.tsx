import { useId, useState, type CSSProperties } from "react";
import type { Source } from "@/rules-engine/creation/character-catalog";
import { attributeLabels, SourceNote } from "./fields";
import styles from "./character-builder.module.css";

type Option<T extends string> = {
  id: T;
  name: string;
  description?: string | null;
  color?: string;
  source?: Source;
  bonus?: keyof typeof attributeLabels | null;
};

function CardDescription({ text, name }: { text: string; name: string }) {
  const [expanded, setExpanded] = useState(false);
  const excerpt = text.slice(0, 175).replace(/\s+\S*$/, "");
  const long = text.length > 180;
  return (
    <>
      <span className={styles.description}>{long && !expanded ? excerpt + "…" : text}</span>
      {long && (
        <button
          type="button"
          className={styles.more}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Réduire" : "Lire la suite"}
          <span className="sr-only"> · {name}</span>
        </button>
      )}
    </>
  );
}

export function ChoiceCards<T extends string>({
  label,
  options,
  value,
  onChange,
  compact = false,
}: {
  label: string;
  options: Option<T>[];
  value: string;
  onChange: (id: T) => void;
  compact?: boolean;
}) {
  const group = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={compact ? styles.legend : "sr-only"}>{label}</legend>
      <div className={compact ? styles.compact : styles.cards}>
        {options.map(({ id, name, description, color, source, bonus }, index) => (
          <div
            className={styles.card}
            key={id}
            style={color ? ({ "--accent": color } as CSSProperties) : undefined}
          >
            <input
              id={group + "-" + index}
              type="radio"
              aria-describedby={bonus ? group + "-bonus-" + index : undefined}
              name={group}
              required
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
            />
            <label htmlFor={group + "-" + index}>{name}</label>
            {bonus && (
              <span id={group + "-bonus-" + index} className={styles.bonus}>
                +1 en {attributeLabels[bonus]}
              </span>
            )}
            {description && <CardDescription text={description} name={name} />}
            {source && <SourceNote source={source} />}
          </div>
        ))}
      </div>
      {!options.length && <p role="status">Aucun choix disponible pour cette sélection.</p>}
    </fieldset>
  );
}
