"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CreationCatalog, OriginCatalog } from "@/rules-engine/creation/character-catalog";
import {
  defaultDisadvantageCreditLimit,
  draftSchema,
  getOriginChoices,
  type CharacterDraft,
} from "@/rules-engine/creation/character-schema";
import {
  evaluateCreation,
  getTrainingKey,
  hasTrainingChoices,
} from "@/rules-engine/creation/character-rules";
import { evaluateOrigin } from "@/rules-engine/creation/origin-rules";
import { fetchCreationOptions, saveCharacterAction } from "../actions";
import { KataFields, SpellFields, TraitFields } from "./catalog-fields";
import { OriginFields } from "./origin-fields";
import { Section, Select, ringLabels } from "./fields";
import { SkillFields, TrainingFields } from "./training-fields";

type BuilderState = { id: string; revision: string | null; draft: CharacterDraft };
type OptionsResult = Awaited<ReturnType<typeof fetchCreationOptions>>;

function useCreationOptions(
  originKey: string,
  initialOptions: CreationCatalog | null,
  initialDraft: CharacterDraft,
) {
  const initialKey = JSON.stringify(getOriginChoices(initialDraft));
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    attempt: number;
    response: OptionsResult;
  } | null>(
    initialOptions
      ? { key: initialKey, attempt: 0, response: { ok: true, catalog: initialOptions } }
      : null,
  );
  const settled = result?.key === originKey && result.attempt === attempt;
  useEffect(() => {
    if (!originKey || settled) return;
    let active = true;
    fetchCreationOptions(JSON.parse(originKey) as unknown)
      .then((response) => {
        if (active) setResult({ key: originKey, attempt, response });
      })
      .catch(() => {
        if (active)
          setResult({
            key: originKey,
            attempt,
            response: { ok: false, message: "Le chargement des options a échoué." },
          });
      });
    return () => {
      active = false;
    };
  }, [originKey, attempt, settled]);

  const response = originKey && settled ? result.response : null;
  return { response, retry: () => setAttempt((value) => value + 1) };
}

export function CharacterForm({
  origins,
  campaigns,
  initial,
  initialOptions,
}: {
  origins: OriginCatalog;
  campaigns: { id: string; name: string; disadvantageCreditLimit: number }[];
  initial: BuilderState;
  initialOptions: CreationCatalog | null;
}) {
  const router = useRouter();
  const form = useForm<CharacterDraft>({
    resolver: zodResolver(draftSchema),
    defaultValues: initial.draft,
  });
  const draft = useWatch({ control: form.control, compute: (values: CharacterDraft) => values });
  const [id] = useState(initial.id);
  const [revision, setRevision] = useState(initial.revision);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveIssues, setSaveIssues] = useState<string[]>([]);
  const origin = getOriginChoices(draft);
  const originReady = evaluateOrigin(origins, origin).issues.length === 0;
  const { response, retry } = useCreationOptions(
    originReady ? JSON.stringify(origin) : "",
    initialOptions,
    initial.draft,
  );
  const catalog = response?.ok ? response.catalog : null;
  const disadvantageCreditLimit =
    campaigns.find(({ id }) => id === draft.campaignId)?.disadvantageCreditLimit ??
    defaultDisadvantageCreditLimit;
  const evaluation = useMemo(
    () => catalog && evaluateCreation(origins, catalog, draft, disadvantageCreditLimit),
    [origins, catalog, draft, disadvantageCreditLimit],
  );
  const trainingKey = getTrainingKey(draft);
  const staleTraining = hasTrainingChoices(draft) && draft.trainingKey !== trainingKey;
  const submitting = form.formState.isSubmitting;

  function clearTraining() {
    form.setValue("schoolSkills", {}, { shouldDirty: true });
    form.setValue("spells", {}, { shouldDirty: true });
    form.setValue("affinity", "", { shouldDirty: true });
    form.setValue("equipment", {}, { shouldDirty: true });
    form.setValue("trainingKey", trainingKey, { shouldDirty: true });
  }

  function submit(finalize: boolean) {
    return form.handleSubmit(
      async (values) => {
        setSaveMessage("");
        setSaveIssues([]);
        try {
          const response = await saveCharacterAction({
            id,
            revision,
            finalize,
            draft: values,
          });
          if (!response.ok) {
            setSaveIssues(response.issues);
            return;
          }
          setRevision(response.revision);
          if (response.finalized) {
            router.push(`/personnages/${response.id}`);
            return;
          }
          setSaveMessage("Brouillon enregistré.");
          if (!revision)
            window.history.replaceState(
              null,
              "",
              `/character-builder?draft=${encodeURIComponent(response.id)}`,
            );
        } catch {
          setSaveIssues(["L’enregistrement a échoué. Réessayez."]);
        }
      },
      (errors) => {
        setSaveMessage("");
        setSaveIssues([
          Object.keys(errors).length
            ? "Corrigez les valeurs saisies avant d’enregistrer."
            : "Le formulaire est invalide.",
        ]);
      },
    );
  }

  return (
    <FormProvider {...form}>
      <form
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
        onSubmit={submit(false)}
        noValidate
      >
        <fieldset className="grid min-w-0 gap-5" disabled={submitting}>
          <Section title="Identité">
            <label className="grid gap-1.5 text-sm font-medium">
              Nom du personnage
              <Input maxLength={100} {...form.register("name")} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Notes
              <textarea
                rows={3}
                maxLength={4000}
                className="rounded-lg border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                {...form.register("notes")}
              />
            </label>
          </Section>
          <Section title="Campagne">
            <Select label="Campagne du personnage" {...form.register("campaignId")}>
              <option value="">Sans campagne</option>
              {campaigns.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
            <Link
              href="/campagnes"
              target="_blank"
              className="text-sm text-primary hover:underline"
            >
              Paramètres de campagne (nouvel onglet)
            </Link>
            <Button
              type="button"
              variant="outline"
              className="justify-self-start"
              onClick={() => router.refresh()}
            >
              Actualiser la liste des campagnes
            </Button>
          </Section>
          <OriginFields catalog={origins} draft={draft} />
          {!originReady && (
            <p className="text-sm text-muted-foreground">
              Complétez l’origine pour accéder aux options de création.
            </p>
          )}
          {originReady && !response && (
            <p role="status" className="text-sm text-muted-foreground">
              Chargement des options…
            </p>
          )}
          {response && !response.ok && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 text-sm text-destructive"
            >
              {response.message}{" "}
              <Button type="button" variant="outline" onClick={retry}>
                Réessayer
              </Button>
            </div>
          )}
          {catalog && evaluation && (
            <>
              {staleTraining ? (
                <Section title="Choix de formation à corriger">
                  <p className="text-sm">
                    Les choix de compétences, d’équipement et de sorts de l’ancienne formation sont
                    conservés. Rétablissez cette formation ou effacez ses choix pour continuer.
                  </p>
                  <div>
                    <Button type="button" variant="outline" onClick={clearTraining}>
                      Effacer les anciens choix de formation
                    </Button>
                  </div>
                </Section>
              ) : (
                <div
                  className="grid gap-5"
                  onChange={() => form.setValue("trainingKey", trainingKey, { shouldDirty: true })}
                >
                  <TrainingFields catalog={catalog} draft={draft} />
                  <SpellFields catalog={catalog} draft={draft} evaluation={evaluation} />
                </div>
              )}
              <SkillFields catalog={catalog} draft={draft} evaluation={evaluation} />
              <TraitFields
                origins={origins}
                catalog={catalog}
                draft={draft}
                evaluation={evaluation}
              />
              <KataFields catalog={catalog} draft={draft} evaluation={evaluation} />
            </>
          )}
        </fieldset>
        <aside className="lg:sticky lg:top-5">
          <Section title="Résumé">
            {evaluation && (
              <>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt>XP restants</dt>
                  <dd className="text-right font-semibold">{evaluation.remaining}</dd>
                  <dt>Réputation</dt>
                  <dd className="text-right">
                    {evaluation.insight} · rang {evaluation.insightRank}
                  </dd>
                  <dt>Honneur</dt>
                  <dd className="text-right">{evaluation.honor ?? "—"}</dd>
                  <dt>Statut</dt>
                  <dd className="text-right">{evaluation.status}</dd>
                </dl>
                <dl className="flex flex-wrap gap-2 border-t border-border pt-3 text-sm">
                  {Object.entries(evaluation.rings).map(([ring, value]) => (
                    <div key={ring} className="rounded border border-border px-2 py-1">
                      <dt className="text-xs text-muted-foreground">
                        {ringLabels[ring as keyof typeof ringLabels]}
                      </dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {evaluation.issues.length > 0 && (
                  <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-4 text-sm text-destructive">
                    {evaluation.issues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {saveIssues.length > 0 && (
              <ul role="alert" className="list-disc space-y-1 pl-4 text-sm text-destructive">
                {saveIssues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            )}
            {saveMessage && (
              <p role="status" className="text-sm">
                {saveMessage}
              </p>
            )}
            <div className="grid gap-2">
              <Button type="submit" variant="outline" disabled={submitting}>
                Enregistrer le brouillon
              </Button>
              <Button
                type="button"
                disabled={submitting || !evaluation || evaluation.issues.length > 0}
                onClick={submit(true)}
              >
                Finaliser le personnage
              </Button>
            </div>
          </Section>
        </aside>
      </form>
    </FormProvider>
  );
}
