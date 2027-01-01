"use client";
import { AcquisitionPicker } from "./acquisition-picker";
import {
  tattooControl,
  replacesActiveTattoo,
  tattooDuration,
  type TattooChoice,
  type TattooPlan,
} from "@/rules-engine/tattoos";
import type { useSheetEditor } from "./sheet-editor";
import styles from "./character-sheet.module.css";

export function TattooPicker({
  plan,
  pending,
  readOnly = false,
  onChange,
}: {
  plan: TattooPlan;
  pending: boolean;
  readOnly?: boolean;
  onChange: (choices: TattooChoice[]) => boolean;
}) {
  const choices = plan.added.map(({ id, schoolRank }) => ({ id, schoolRank }));
  return (
    <div className="grid gap-2 text-sm print:hidden">
      {plan.incomplete && (
        <p role="alert">
          Historique d’école incomplet. Les dons sans rang vérifiable sont indisponibles.
        </p>
      )}
      {plan.groups.map(({ schoolRank, remaining }) => (
        <div key={schoolRank} className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Rang {schoolRank} · {remaining} choix gratuit{remaining === 1 ? "" : "s"} restant
            {remaining === 1 ? "" : "s"}
          </span>
          {!readOnly && remaining > 0 && (
            <AcquisitionPicker
              title="Choisir un tatouage"
              hint={`Rang ${schoolRank} · Vous pouvez reporter ce choix.`}
              confirm="Choisir ce tatouage"
              pending={pending}
              options={plan.options.map((t) => ({
                ...t,
                schoolRank,
                source: { sourcebook: t.sourcebookName ?? "Livre de base", page: t.sourcePage },
              }))}
              details={(t) => tattooDuration(t, plan.rank)}
              acquire={(t) => onChange([...choices, { schoolRank, id: t.id }])}
            />
          )}
        </div>
      ))}
      {plan.added.map(({ tattoo, schoolRank }) => (
        <div key={tattoo.id} className="flex flex-wrap items-center justify-between gap-2">
          <strong>
            {tattoo.name} · rang {schoolRank}
          </strong>
          <button
            className={styles.actionButton}
            type="button"
            disabled={pending}
            onClick={() => onChange(choices.filter((c) => c.id !== tattoo.id))}
          >
            Annuler ce choix
          </button>
        </div>
      ))}
    </div>
  );
}

export function TattooList({
  editor,
  plan,
  alert,
}: {
  editor: ReturnType<typeof useSheetEditor>;
  plan: TattooPlan;
  alert: boolean;
}) {
  const active = plan.acquired.find((t) => t.active);
  const labels = {
    activate: "Activer",
    stop: "Désactiver",
    use: "Utilisé",
    reset: "Réinitialiser",
  };
  return (
    <div className="grid gap-4 text-sm">
      <p>
        Pour activer un tatouage, découvrez-le et effectuez une action gratuite, sauf indication
        contraire. Un seul peut être actif à la fois, en plus de la Mante. Appliquez vous-même les
        effets et les durées.
      </p>
      {plan.acquired.map((entry) => {
        const { tattoo: t, active: isActive, used, schoolRank } = entry;
        const action = tattooControl(entry);
        const phoenix = t.rules.trigger === "DOWN_WITH_VOID";
        const replaces = replacesActiveTattoo(entry) && active;
        return (
          <article key={t.id} className="grid break-inside-avoid gap-1 border-t pt-2">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <strong className="font-serif text-base">
                {t.name}
                {isActive && " · actif"}
                {used && " · indisponible"}
              </strong>
              <small>
                {schoolRank
                  ? `Don du rang ${schoolRank}${schoolRank > plan.rank ? " (conservé)" : ""}`
                  : "Ajout libre"}{" "}
                · {t.sourcebookName ?? "Livre de base"}, p. {t.sourcePage}
              </small>
            </div>
            <strong>{tattooDuration(t, plan.rank)}</strong>
            <p>{t.description}</p>
            {phoenix && !used && alert && (
              <p role="alert" className="font-semibold text-destructive">
                Le Phénix se déclenche si le tatouage est découvert. Dépensez tout votre Vide et
                soignez 10 Blessures par rang d’école.
              </p>
            )}
            {action && (
              <div className="mt-1 flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  className={styles.actionButton}
                  disabled={editor.pending || editor.active}
                  onClick={() => editor.trackTattoo({ id: t.id, action })}
                >
                  {labels[action]}
                </button>
                {replaces && (
                  <small>
                    Remplace {replaces.tattoo.name}
                    {replaces.tattoo.slug === "crane" && " et fait perdre les dés inutilisés"}.
                  </small>
                )}
                {phoenix && <small>Ne désactive aucun autre tatouage.</small>}
              </div>
            )}
          </article>
        );
      })}
      {editor.active && plan.acquired.length > 0 && (
        <small className="print:hidden">
          Terminez la modification de la fiche pour reprendre le suivi en partie.
        </small>
      )}
      <TattooPicker
        readOnly={!editor.active}
        plan={plan}
        pending={editor.pending}
        onChange={editor.chooseTattoos}
      />
    </div>
  );
}
