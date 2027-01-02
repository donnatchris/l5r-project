import { useState } from "react";
import { setCurrencyAction } from "./actions";
import { currencies, currencyChangeSchema, type CurrencyChange } from "./schemas";

const currencyColors = {
  koku: "#caa345",
  bu: "#b1b5b9",
  zeni: "#ba7333",
} satisfies Record<CurrencyChange["name"], string>;

function Coin({ name }: { name: CurrencyChange["name"] }) {
  return (
    <svg
      aria-hidden="true"
      width="26"
      height="26"
      viewBox="-51 -51 102 102"
      fill="none"
      stroke="#79654e"
      strokeWidth="3"
      className="shrink-0"
    >
      <circle r="49" fill={currencyColors[name]} />
      <circle r="40" strokeWidth="1.5" />
      <rect x="-12" y="-12" width="24" height="24" rx="2" fill="#554939" stroke="none" />
      {[0, 90, 180, 270].map((angle) => (
        <path key={angle} transform={`rotate(${angle})`} d="M0 -39V-21 M-7 -33H7 M-9 -26H9" />
      ))}
    </svg>
  );
}

export function MoneyPanel({
  id,
  resources,
}: {
  id: string;
  resources: { name: string; amount: string }[];
}) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {currencies.map((name) => (
        <CurrencyField
          key={name}
          id={id}
          name={name}
          amount={resources.find((resource) => resource.name === name)?.amount ?? "0"}
        />
      ))}
    </div>
  );
}

function CurrencyField({
  id,
  name,
  amount,
}: {
  id: string;
  name: CurrencyChange["name"];
  amount: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (draft === null || pending) return;
    const change = currencyChangeSchema.safeParse({ name, amount: Number(draft) });
    if (!change.success || !/^\d+$/.test(draft)) {
      setError("Saisissez un entier de 0 à 999 999 999.");
      return;
    }
    setPending(true);
    try {
      const result = await setCurrencyAction(id, change.data);
      if (result.error) setError(result.error);
      else {
        setDraft(null);
        setError("");
      }
    } catch {
      setError("Montant non enregistré. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <label className="grid gap-1 text-sm font-semibold">
        <span className="flex items-center gap-1.5 capitalize">
          <Coin name={name} />
          {name}
        </span>
        <input
          className="w-full rounded border border-current/25 bg-transparent p-2 tabular-nums outline-current disabled:opacity-60"
          type="text"
          inputMode="numeric"
          value={draft ?? amount}
          disabled={pending}
          aria-invalid={!!error}
          onChange={(event) => {
            setDraft(event.target.value);
            setError("");
          }}
          onBlur={save}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
