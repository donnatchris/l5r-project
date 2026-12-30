"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { cinzel } from "@/app/fonts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CreationCatalog, OriginCatalog } from "@/rules-engine/creation/character-catalog";
import {
  defaultStartingXp,
  saveRequestSchema,
  startingXpSchema,
  draftSchema,
  getOriginChoices,
  type CharacterDraft,
} from "@/rules-engine/creation/character-schema";
import { getTrainingKey } from "@/rules-engine/creation/character-rules";
import { evaluateOrigin } from "@/rules-engine/creation/origin-rules";
import { fetchCreationOptions, saveCharacterAction } from "../actions";
import styles from "./character-builder.module.css";
import { OriginFields } from "./origin-fields";
import { Section, Select } from "./fields";
import { TrainingFields } from "./training-fields";

type BuilderState = { id: string; revision: string | null; draft: CharacterDraft };
type TrainingOptions = Pick<CreationCatalog, "school" | "skills">;
type OptionsResult = Awaited<ReturnType<typeof fetchCreationOptions>>;

function useCreationOptions(
  originKey: string,
  initialOptions: TrainingOptions | null,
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
  campaigns: { id: string; name: string }[];
  initial: BuilderState;
  initialOptions: TrainingOptions | null;
}) {
  const router = useRouter();
  const form = useForm<CharacterDraft>({
    resolver: zodResolver(draftSchema),
    defaultValues: initial.draft,
  });
  const draft = useWatch({ control: form.control, compute: (values: CharacterDraft) => values });
  const [startingXp, setStartingXp] = useState(String(defaultStartingXp));
  const [issues, setIssues] = useState<string[]>([]);
  const [created, setCreated] = useState(false);
  const origin = evaluateOrigin(origins, draft);
  const { response, retry } = useCreationOptions(
    origin.issues.length ? "" : JSON.stringify(getOriginChoices(draft)),
    initialOptions,
    initial.draft,
  );
  const catalog = response?.ok ? response.catalog : null;
  const schoolName =
    origin.school?.name ??
    (draft.path === "RONIN_WITHOUT_SCHOOL" ? "Rônin sans école" : "À choisir");
  const previewXp = startingXp.trim() ? startingXpSchema.safeParse(Number(startingXp)) : null;
  const submitting = form.formState.isSubmitting || created;

  const submit = form.handleSubmit(
    async (values) => {
      const xp = startingXp.trim() ? startingXpSchema.safeParse(Number(startingXp)) : null;
      if (!xp?.success) {
        setIssues(["Saisissez un nombre entier positif ou nul pour les XP de départ."]);
        return;
      }
      const choices = saveRequestSchema.shape.draft.strip().parse(values);
      setIssues([]);
      try {
        const result = await saveCharacterAction({
          id: initial.id,
          revision: initial.revision,
          startingXp: xp.data,
          draft: choices,
        });
        if (!result.ok) {
          setIssues(result.issues);
          return;
        }
        setCreated(true);
        router.replace(`/personnages/${result.id}?creation=1`);
      } catch {
        setIssues(["L’enregistrement a échoué. Réessayez."]);
      }
    },
    () => setIssues(["Vérifiez les données saisies."]),
  );

  return (
    <FormProvider {...form}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <fieldset className={styles.fields} disabled={submitting}>
          <Section title="Identité">
            <div className={styles.identity}>
              <label className="grid content-start gap-1.5 text-sm font-medium">
                Nom du personnage
                <Input maxLength={100} required {...form.register("name")} />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                XP de départ
                <Input
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={startingXp}
                  onChange={(event) => setStartingXp(event.target.value)}
                />
                {draft.path === "RONIN_WITHOUT_SCHOOL" && (
                  <small>+25 XP pour ce parcours de rônin.</small>
                )}
                {draft.path === "RONIN_PATH" && <small>+10 XP pour ce parcours de rônin.</small>}
              </label>
            </div>
            <Select label="Campagne du personnage" {...form.register("campaignId")}>
              <option value="">Sans campagne</option>
              {campaigns.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </Section>
          <OriginFields catalog={origins} draft={draft} />
          {response && !response.ok && (
            <div className={styles.notice}>
              <p role="alert" className="text-destructive">
                {response.message}
              </p>
              <Button type="button" variant="outline" onClick={retry}>
                Réessayer
              </Button>
            </div>
          )}
          {origin.issues.length === 0 && !response && (
            <p role="status" className={styles.notice}>
              Chargement de la formation…
            </p>
          )}
          {catalog && (
            <div onChange={() => form.setValue("trainingKey", getTrainingKey(draft))}>
              <TrainingFields catalog={catalog} draft={draft} />
            </div>
          )}
        </fieldset>
        <aside className={styles.summary} aria-labelledby="builder-summary">
          <h2 id="builder-summary">Récapitulatif</h2>
          <p className={`${styles.characterName} ${cinzel.className}`}>
            {draft.name.trim() || "Personnage sans nom"}
          </p>
          <dl className={styles.details}>
            <div>
              <dt>Affiliation</dt>
              <dd>{origin.affiliation?.name ?? "À choisir"}</dd>
            </div>
            <div>
              <dt>Famille</dt>
              <dd>{origin.family?.name ?? "—"}</dd>
            </div>
            <div>
              <dt>Formation</dt>
              <dd>{schoolName}</dd>
            </div>
            <div className={styles.experience}>
              <dt>XP de départ</dt>
              <dd>{previewXp?.success ? previewXp.data : "—"}</dd>
            </div>
          </dl>
          {issues.length > 0 && (
            <ul role="alert" className={styles.errors}>
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
          {origin.issues.length > 0 && (
            <p className={styles.hint}>Complétez l’origine pour accéder à la création.</p>
          )}
          <Button type="submit" className={styles.submit} disabled={submitting || !catalog}>
            {submitting ? "Création…" : "Créer le personnage"}
            <ArrowRight aria-hidden="true" size={17} />
          </Button>
        </aside>
      </form>
    </FormProvider>
  );
}
