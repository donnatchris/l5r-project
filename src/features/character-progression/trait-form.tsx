"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { TraitParameters } from "@/features/character-builder/components/catalog-fields";
import type { SkillGroup } from "@/generated/prisma/enums";
import { evaluateTraitPrice, type TraitPriceContext } from "@/rules-engine/creation/catalog-rules";
import { Section, Select, SourceNote } from "@/features/character-builder/components/fields";
import {
  acquisitionConditions,
  type CampaignTrait,
  type TraitAcquisition,
} from "@/rules-engine/progression/trait-acquisition";
import { betrothalDiscount } from "@/rules-engine/creation/trait-effects";
import { acquireTraitAction, trainForSchoolAction } from "./actions";

export function TraitAcquisitionForm({
  id,
  traits,
  skills,
  affiliations,
  availableXp,
  priceContext,
  schoolSkillSlugs,
  schools,
  betrothed,
  onAdd,
  selectedTrait,
  formId,
}: {
  id: string;
  traits: CampaignTrait[];
  skills: { slug: string; name: string; group: SkillGroup | null }[];
  affiliations: { slug: string; name: string }[];
  availableXp: number;
  priceContext: Omit<TraitPriceContext, "choices">;
  schoolSkillSlugs: string[];
  schools: { id: string; name: string }[];
  betrothed?: string;
  formId?: string;
  selectedTrait?: CampaignTrait;
  onAdd?: (acquisition: TraitAcquisition) => string[];
}) {
  const router = useRouter();
  const [schoolId, setSchoolId] = useState("");
  const [approved, setApproved] = useState(false);
  const [choiceId, setTraitId] = useState("");
  const traitId = selectedTrait?.id ?? choiceId;
  const [choices, setChoices] = useState<TraitAcquisition["choices"]>({});
  const [issues, setIssues] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<TraitAcquisition["mode"]>("PURCHASE");
  const trait = selectedTrait ?? traits.find((row) => row.id === traitId);
  const transition = trait?.effects?.some(({ kind }) => kind === "SCHOOL_TRANSITION");
  const price =
    trait &&
    evaluateTraitPrice(trait, {
      ...priceContext,
      choices,
      additionalDiscount: betrothalDiscount(trait.slug, choices, betrothed),
    });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trait || pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setIssues([]);
    try {
      const acquisition: TraitAcquisition = {
        traitId,
        choices,
        mode: trait.kind === "ADVANTAGE" ? mode : "GRANT",
        gmApproved: data.get("gmApproved") === "on",
        note: String(data.get("note") ?? "").trim(),
        schoolId: transition ? schoolId : undefined,
      };
      if (onAdd) {
        setIssues(onAdd(acquisition));
        return;
      }
      const result = await acquireTraitAction(id, acquisition);
      if (result.length) setIssues(result);
      else router.push(`/personnages/${id}`);
    } catch {
      setIssues(["L’acquisition a échoué. Réessayez."]);
    } finally {
      setPending(false);
    }
  }

  const form = (
    <form id={formId} onSubmit={submit}>
      <fieldset disabled={pending} className="grid gap-4">
        {!selectedTrait && (
          <Select
            label="Avantage ou désavantage"
            value={traitId}
            onChange={(event) => {
              setTraitId(event.target.value);
              setChoices({});
              setMode("PURCHASE");
              setSchoolId("");
              setApproved(false);
              setIssues([]);
            }}
          >
            <option value="">Choisir</option>
            {(["ADVANTAGE", "DISADVANTAGE"] as const).map((kind) => (
              <optgroup key={kind} label={kind === "ADVANTAGE" ? "Avantages" : "Désavantages"}>
                {traits
                  .filter((row) => row.kind === kind)
                  .map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </Select>
        )}
        {trait && (
          <div key={traitId} className="grid gap-4">
            <details className="text-sm">
              <summary className="cursor-pointer">Description et source</summary>
              <p>{trait.description}</p>
              <SourceNote source={trait.source} />
            </details>
            <TraitParameters
              trait={trait}
              selection={{ traitId, choices }}
              skills={skills}
              affiliations={affiliations}
              priceContext={priceContext}
              schoolSkillSlugs={schoolSkillSlugs}
              update={(key, value) => {
                setApproved(false);
                setChoices((current) => {
                  const next = { ...current, [key]: value };
                  if (
                    trait.pricing?.share &&
                    trait.pricing.basis?.kind === "SUM" &&
                    trait.pricing.basis.parameters.some((parameter) => parameter.key === key)
                  )
                    delete next[trait.pricing.share.key];
                  return next;
                });
              }}
            />
            {transition && (
              <Select
                label="Nouvelle école"
                value={schoolId}
                required
                onChange={(event) => {
                  setSchoolId(event.target.value);
                  setApproved(false);
                }}
              >
                <option value="">Choisir</option>
                {schools.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
            {trait.kind === "ADVANTAGE" ? (
              <>
                <Select
                  label="Mode d’acquisition"
                  value={mode}
                  onChange={(event) => {
                    setMode(event.target.value === "GRANT" ? "GRANT" : "PURCHASE");
                    setApproved(false);
                  }}
                >
                  <option value="PURCHASE">Achat avec des XP</option>
                  {!transition && <option value="GRANT">Récompense accordée par le MJ</option>}
                </Select>
                {mode === "PURCHASE" && price?.status === "PRICED" && (
                  <p className="text-sm" role="status">
                    Coût de l’achat {price.points} XP
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm">Ce désavantage rapporte 0 XP en campagne.</p>
            )}
            <label className="grid gap-1 text-sm">
              Circonstances de l’acquisition
              <span className="text-muted-foreground">{acquisitionConditions[trait.subtype]}</span>
              <textarea
                name="note"
                onChange={() => setApproved(false)}
                rows={3}
                maxLength={1000}
                className="rounded-lg border border-input bg-background px-2.5 py-2"
              />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="gmApproved"
                required
                className="mt-1"
                checked={approved}
                onChange={(event) => setApproved(event.target.checked)}
              />
              Je confirme l’accord du MJ et le respect des conditions de cette option.
            </label>
            <SourceNote source={{ sourcebook: "Livre de base", page: 146 }} />
            {!formId && (
              <Button type="submit" className="justify-self-start" disabled={pending}>
                {onAdd ? "Ajouter au brouillon" : "Enregistrer l’acquisition"}
              </Button>
            )}
          </div>
        )}
        {issues.length > 0 && (
          <ul role="alert" className="list-disc space-y-1 pl-4 text-sm text-destructive">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        )}
      </fieldset>
    </form>
  );
  if (selectedTrait) return form;
  return (
    <Section title="Acquisition en campagne">
      <p className="text-sm">{availableXp} XP disponibles</p>
      {form}
    </Section>
  );
}

export function SchoolTrainingForm({
  id,
  name,
  nextInsightRank,
  skills,
}: {
  id: string;
  name: string;
  nextInsightRank: number;
  skills: { id: string; name: string; nextRank: number; cost: number }[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const skillId = String(new FormData(event.currentTarget).get("skillId") ?? "");
    setPending(true);
    try {
      const result = await trainForSchoolAction(id, skillId);
      setIssues(result);
      if (!result.length) router.refresh();
    } catch {
      setIssues(["L’entraînement a échoué. Réessayez."]);
    } finally {
      setPending(false);
    }
  }

  return (
    <Section title={`Formation en attente · ${name}`}>
      <p className="text-sm">
        Rang de Réputation requis · {nextInsightRank}. Les techniques exigent au moins un rang dans
        les compétences d’école requises.
      </p>
      <form className="grid gap-3" onSubmit={submit}>
        <Select label="Compétence à augmenter d’un rang" name="skillId" required disabled={pending}>
          <option value="">Choisir</option>
          {skills.map(({ id, name, nextRank, cost }) => (
            <option key={id} value={id}>
              {name} · rang {nextRank} · {cost} XP
            </option>
          ))}
        </Select>
        <Button type="submit" disabled={pending} className="justify-self-start">
          Acheter le rang suivant
        </Button>
        {issues.length > 0 && (
          <p role="alert" className="text-sm text-destructive">
            {issues.join(" ")}
          </p>
        )}
      </form>
    </Section>
  );
}
