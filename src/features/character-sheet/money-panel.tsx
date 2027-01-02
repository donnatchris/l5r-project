import { useState } from "react";
import { setCurrencyAction } from "./actions";
import { currencies, currencyChangeSchema, type CurrencyChange } from "./schemas";

const currencyColors = {
  koku: "text-[#795600] [&_input]:border-[#be941f] [&_input]:bg-[#fff6d6]",
  bu: "text-[#505b69] [&_input]:border-[#98a4b3] [&_input]:bg-[#eef1f5]",
  zeni: "text-[#903f1c] [&_input]:border-[#c47a50] [&_input]:bg-[#ffecdf]",
} satisfies Record<CurrencyChange["name"], string>;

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
      <label className={`grid gap-1 text-sm font-semibold ${currencyColors[name]}`}>
        <span className="capitalize">{name}</span>
        <input
          className="w-full rounded border outline-current p-2 tabular-nums disabled:opacity-60"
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
