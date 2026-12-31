"use client";

import { ringLabels } from "@/features/character-builder/components/fields";
import type { KihoOption, KihoChoice, planKihos } from "@/rules-engine/kihos";
import { AcquisitionPicker } from "./acquisition-picker";

const types = {
  INTERNAL: "Interne",
  KHARMIC: "Karmique",
  MYSTICAL: "Mystique",
  MARTIAL: "Martial",
};

export function kihoDetails(k: Pick<KihoOption, "ring" | "masteryLevel" | "type" | "atemi">) {
  return [ringLabels[k.ring], "Maîtrise " + k.masteryLevel, types[k.type], k.atemi ? "Atemi" : null]
    .filter(Boolean)
    .join(" · ");
}

export function KihoPicker({
  plan,
  choices,
  remainingXp,
  pending,
  onChange,
}: {
  plan: ReturnType<typeof planKihos>;
  choices: KihoChoice[];
  remainingXp: number;
  pending: boolean;
  onChange: (choices: KihoChoice[]) => boolean;
}) {
  return (
    <div className="grid gap-2 text-sm">
      {plan.singleElement && plan.groups.some((g) => g.insightRank === 1) && (
        <p>
          Les trois kiho de départ doivent partager un élément. Vous gagnez +1 en maîtrise pour cet
          élément.
        </p>
      )}
      {plan.incomplete && (
        <p role="status">
          Historique d’école incomplet. Certains choix de kiho ne peuvent pas être calculés.
        </p>
      )}
      {plan.error && <p role="alert">{plan.error}</p>}
      {choices.map(({ id, insightRank }) => {
        const selection = plan.added.find((a) => a.kiho.id === id);
        return (
          <div key={id} className="flex items-center justify-between gap-2 border-b py-1">
            <span>
              {selection?.kiho.name ?? "Choix indisponible"}{" "}
              {selection && (
                <small> · {insightRank ? "Rang " + insightRank : selection.cost + " XP"}</small>
              )}
            </span>
            <button
              type="button"
              className="cursor-pointer underline underline-offset-4"
              disabled={pending}
              onClick={() => onChange(choices.filter((c) => c.id !== id))}
            >
              Retirer
            </button>
          </div>
        );
      })}
      {plan.groups.map((group) => {
        const { insightRank, remaining, options } = group;
        const label =
          insightRank === 1 ? "Création" : insightRank ? "Rang " + insightRank : "Achat en XP";
        const hint = insightRank
          ? "Choix gratuits restants · " + remaining
          : [
              remainingXp + " XP disponibles",
              remaining === 1 ? "1 achat possible" : remaining + " achats possibles",
            ].join(" · ");
        return (
          <div className="flex flex-wrap items-center gap-2" key={insightRank ?? "purchase"}>
            {options.length ? (
              <AcquisitionPicker
                title={label + " · " + (insightRank ? "Choisir un kiho" : "Acheter un kiho")}
                hint={hint}
                options={options}
                pending={pending}
                confirm={insightRank ? "Choisir" : "Ajouter à la sélection"}
                details={(k) => kihoDetails(k) + (k.cost ? " · " + k.cost + " XP" : " · Gratuit")}
                unavailable={(k) =>
                  k.cost > 0 && k.cost > remainingXp ? "XP insuffisants" : undefined
                }
                acquire={(k) => onChange([...choices, { id: k.id, insightRank }])}
              />
            ) : (
              <span>{label} · Aucun kiho disponible avec vos Anneaux et votre rang.</span>
            )}
            <small>{hint}</small>
          </div>
        );
      })}
    </div>
  );
}
