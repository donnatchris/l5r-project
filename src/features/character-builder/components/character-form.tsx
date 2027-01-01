"use client";

import { planTattoos, startingTattoos } from "@/rules-engine/tattoos";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import type { CSSProperties } from "react";
import { FreeAdditionsField } from "@/components/free-additions-field";
import { WoundOptions } from "@/components/wound-options";
import { defaultWoundMultiplier, woundMultiplierSchema } from "@/rules-engine/wounds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { OriginCatalog } from "@/rules-engine/creation/character-catalog";
import {
  defaultStartingXp,
  saveRequestSchema,
  startingXpSchema,
  draftSchema,
  getOriginChoices,
  type CharacterDraft,
} from "@/rules-engine/creation/character-schema";
import { TattooPicker } from "@/features/character-sheet/tattoo-picker";
import { KihoPicker } from "@/features/character-sheet/kiho-picker";
import { SheetHelp } from "@/features/character-sheet/sheet-help";
import { planKihos, startingKihoTraining } from "@/rules-engine/kihos";
import {
  getTrainingKey,
  getRings,
  startingAttributes,
} from "@/rules-engine/creation/character-rules";
import { evaluateOrigin, isTrueRonin } from "@/rules-engine/creation/origin-rules";
import { fetchCreationOptions, saveCharacterAction } from "../actions";
import styles from "./character-builder.module.css";
import { clanColor } from "../clan-color";
import { OriginFields } from "./origin-fields";

import { TrainingFields } from "./training-fields";

type BuilderState = { id: string; revision: string | null; draft: CharacterDraft };
type TrainingOptions = Extract<OptionsResult, { ok: true }>["catalog"];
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
  campaigns,
  origins,
  initial,
  initialOptions,
}: {
  campaigns: {
    id: string;
    name: string;
    disadvantageCreditLimit: number;
    woundMultiplier: number;
  }[];
  origins: OriginCatalog;
  initial: BuilderState;
  initialOptions: TrainingOptions | null;
}) {
  const router = useRouter();
  const form = useForm<CharacterDraft>({
    resolver: zodResolver(draftSchema),
    defaultValues: initial.draft,
  });
  const draft = useWatch({ control: form.control, compute: (values: CharacterDraft) => values });
  const campaign = campaigns.find((row) => row.id === draft.campaignId);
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
  const tattooPlan = planTattoos(
    startingTattoos(catalog?.school?.id, catalog?.tattoos),
    1,
    draft.tattoos,
  );
  const kihoPlan = planKihos(
    startingKihoTraining(catalog?.school ?? null, catalog?.kihos, draft.allowOptionalKihos),
    getRings(startingAttributes(origin.family?.bonus, catalog?.school)),
    1,
    draft.kihos,
  );
  const [step, setStep] = useState(1);
  const navigation = useRef<HTMLElement>(null);
  const ronin = isTrueRonin(draft.path);
  const steps = [
    {
      label: "Clan",
      title: "Choisissez votre origine",
      description:
        "Un clan réunit des familles de samurai qui servent un même seigneur. Vous pouvez aussi rejoindre les Familles Impériales ou la Confrérie de Shinsei, ou jouer un rônin, un samurai sans maître.",
      selection:
        draft.path === "RONIN_WITHOUT_SCHOOL"
          ? "Rônin sans école"
          : draft.path === "RONIN_PATH"
            ? "Rônin avec voie de rang 1"
            : origin.affiliation?.name,
    },
    {
      label: "Famille",
      title: ronin ? "Sans famille" : "Choisissez votre famille",
      description: ronin
        ? "Votre rônin n’a jamais prêté allégeance à un clan. Vous ne choisissez donc pas de famille et ne recevez aucun bonus familial."
        : origin.affiliation?.kind === "MONASTIC_BROTHERHOOD"
          ? "Dans la Confrérie de Shinsei, l’ordre monastique tient lieu de famille. Choisissez celui dont votre moine suit les enseignements."
          : draft.path === "CLAN_RONIN"
            ? "Choisissez la famille de votre rônin avant son bannissement. Il conserve son bonus familial même s’il ne porte plus son nom."
            : "Votre famille vous transmet ses traditions et vous accorde un bonus à un trait. Indiquez l’année de campagne pour voir aussi les familles propres à cette époque.",
      selection: ronin ? "Sans famille" : origin.family?.name,
    },
    {
      label: "École",
      title: ronin ? "Formation de rônin" : "Choisissez votre école",
      description:
        draft.path === "RONIN_WITHOUT_SCHOOL"
          ? "Vous avez choisi l’option 1, sans école (+25 XP). Choisissez une armure d’ashigaru ou une armure légère. Pour changer de parcours, revenez à l’étape « Clan »."
          : draft.path === "RONIN_PATH"
            ? "Vous avez choisi l’option 2, avec une voie de rang 1 (+10 XP). Choisissez le groupe de rônin qui vous a enseigné votre première technique en sélectionnant sa voie."
            : draft.path === "CLAN_RONIN"
              ? "Choisissez l’école qui a formé votre rônin avant son bannissement. Il en garde les enseignements, mais ne peut plus y progresser."
              : "L’école où votre personnage a étudié détermine ses compétences de départ et sa première technique. Choisissez la formation qui correspond au rôle que vous souhaitez jouer.",
      selection: draft.path === "RONIN_WITHOUT_SCHOOL" ? "Sans école" : origin.school?.name,
    },
    {
      label: "Nom et XP",
      title: "Nom, expérience et héroïsme",
      description:
        "Donnez un nom à votre personnage et reprenez les valeurs fixées par votre meneur de jeu. Les points d’expérience (XP) servent à améliorer le personnage et l’héroïsme détermine combien de blessures il peut encaisser.",
      selection: draft.name.trim(),
    },
  ];
  const canAdvance =
    step === 1 ? !!origin.affiliation : step === 2 ? ronin || !!origin.family : !!catalog;

  function goTo(target: number) {
    setIssues([]);
    setStep(target);
    navigation.current?.focus({ preventScroll: true });
    navigation.current?.scrollIntoView({ block: "start" });
  }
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
      <form
        className={styles.form}
        style={{ "--accent": clanColor(origin.affiliation) } as CSSProperties}
        onSubmit={(event) => {
          if (step === 4 && catalog && !submitting) return submit(event);
          event.preventDefault();
          if (canAdvance && !submitting && step < 4) goTo(step + 1);
        }}
      >
        <nav
          ref={navigation}
          tabIndex={-1}
          aria-label="Étapes de création"
          className={styles.steps}
        >
          {steps.map(({ label, selection }, index) => (
            <button
              type="button"
              key={label}
              disabled={submitting || index + 1 >= step}
              aria-current={index + 1 === step ? "step" : undefined}
              onClick={() => goTo(index + 1)}
            >
              <span>{index + 1 < step ? <Check size={17} aria-hidden /> : index + 1}</span>
              <strong>{label}</strong>
              <small>{selection}</small>
            </button>
          ))}
        </nav>
        <fieldset className={styles.fields} disabled={submitting} key={step}>
          <header className={styles.stepIntro}>
            <h2 className="font-serif">{steps[step - 1].title}</h2>
            <p>{steps[step - 1].description}</p>
          </header>
          {step < 4 && <OriginFields catalog={origins} draft={draft} step={step} />}
          {step === 3 && (
            <>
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
            </>
          )}
          {step === 4 && (
            <div className={styles.identity}>
              <label className="grid content-start gap-1.5 text-sm font-medium">
                Nom du personnage
                <Input pattern=".*\S.*" maxLength={100} required {...form.register("name")} />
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
              {campaigns.length > 0 && (
                <label className="grid content-start gap-1.5 text-sm font-medium">
                  Campagne
                  <select
                    className="rounded-md border bg-background p-2"
                    {...form.register("campaignId", {
                      onChange: () => form.setValue("woundMultiplier", null),
                    })}
                  >
                    <option value="">Sans campagne</option>
                    {campaigns.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                  {campaign && (
                    <small>
                      Plafond des désavantages à la création : {campaign.disadvantageCreditLimit}{" "}
                      XP.
                    </small>
                  )}
                </label>
              )}
              <label className="grid content-start gap-1.5 text-sm font-medium">
                Héroïsme · PV par niveau
                <select
                  className="rounded-md border bg-background p-2"
                  value={draft.woundMultiplier ?? (campaign ? "" : defaultWoundMultiplier)}
                  onChange={(event) =>
                    form.setValue(
                      "woundMultiplier",
                      event.target.value
                        ? woundMultiplierSchema.parse(Number(event.target.value))
                        : null,
                    )
                  }
                >
                  <WoundOptions inherit={campaign?.woundMultiplier} />
                </select>
                <small>
                  Indemne reste à Terre × 5. Ce choix s’applique aux sept niveaux suivants.
                </small>
              </label>
              <FreeAdditionsField {...form.register("allowFreeAdditions")} />
              <label className="flex items-start gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="mt-1 accent-primary"
                  {...form.register("allowOptionalKihos")}
                />
                Autoriser les kiho hors Confrérie (autres moines, shugenja et ninjas mystiques avec
                accord du MJ)
              </label>
              {tattooPlan.groups.length > 0 && (
                <section className="col-span-full grid gap-2 rounded-lg border p-4">
                  <h3 className="font-serif text-lg">Tatouages</h3>
                  <p className="text-sm">
                    Vous pouvez compléter vos choix gratuits plus tard depuis la feuille.
                  </p>
                  <TattooPicker
                    plan={tattooPlan}
                    pending={submitting}
                    onChange={(choices) => {
                      form.setValue("tattoos", choices);
                      return true;
                    }}
                  />
                </section>
              )}
              {(kihoPlan.groups.length > 0 || !!draft.kihos?.length) && (
                <section className="col-span-full grid gap-2 rounded-lg border p-4">
                  <h3 className="font-serif text-lg">
                    <SheetHelp topic="kiho">Kiho</SheetHelp>
                  </h3>
                  {catalog?.school?.kihoRules && (
                    <p className="text-sm">
                      Vous pouvez compléter vos choix gratuits plus tard depuis la feuille.
                    </p>
                  )}
                  <KihoPicker
                    plan={kihoPlan}
                    choices={draft.kihos ?? []}
                    remainingXp={Number(startingXp) - kihoPlan.cost}
                    pending={submitting}
                    onChange={(choices) => {
                      form.setValue("kihos", choices);
                      return true;
                    }}
                  />
                </section>
              )}
            </div>
          )}
        </fieldset>
        <div className={styles.actions}>
          {issues.length > 0 && (
            <ul role="alert" className={styles.errors}>
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between gap-2">
            {step > 1 && (
              <button
                className={styles.previous}
                type="button"
                disabled={submitting}
                onClick={() => goTo(step - 1)}
              >
                <ArrowLeft size={17} aria-hidden /> Retour
              </button>
            )}
            <Button type="submit" className={styles.submit} disabled={submitting || !canAdvance}>
              {step < 4 ? "Continuer" : submitting ? "Création…" : "Créer le personnage"}
              <ArrowRight aria-hidden="true" size={17} />
            </Button>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
