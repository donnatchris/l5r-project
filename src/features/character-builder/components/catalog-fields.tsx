"use client";

import { useState } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ring } from "@/generated/prisma/enums";
import type {
  CreationCatalog,
  OriginCatalog,
  TraitOption,
} from "@/rules-engine/creation/character-catalog";
import {
  evaluateTraitPrice,
  isTraitPriceOptionAvailable,
  servantLimitIssue,
  type TraitPriceContext,
} from "@/rules-engine/creation/catalog-rules";
import type { CharacterDraft } from "@/rules-engine/creation/character-schema";
import {
  eligibleSpells,
  evaluateCreation,
  spellRingsFor,
  traitAvailability,
} from "@/rules-engine/creation/character-rules";
import { Section, Select, SourceNote, attributeLabels, ringLabels } from "./fields";

import { hasTraitAgreement, needsTraitAgreement } from "@/rules-engine/creation/trait-effects";

type Evaluation = ReturnType<typeof evaluateCreation>;
type TraitSelection = CharacterDraft["traits"][number];

export function TraitParameters({
  trait,
  selection,
  skills,
  affiliations,
  priceContext,
  schoolSkillSlugs,
  update,
}: {
  trait: TraitOption;
  selection: TraitSelection;
  skills: Pick<CreationCatalog["skills"][number], "slug" | "name" | "group">[];
  affiliations: Pick<OriginCatalog["affiliations"][number], "slug" | "name">[];
  priceContext: Omit<TraitPriceContext, "choices">;
  schoolSkillSlugs?: readonly string[];
  update: (key: string, value: string | number) => void;
}) {
  const basis = trait.pricing?.basis;
  const extra = trait.pricing?.extra;
  const share = trait.pricing?.share;
  const adjudicated = trait.pricing?.adjudicatedExtra;
  const holdingCost =
    share && basis?.kind === "SUM"
      ? basis.parameters[0]?.options.find(
          ({ key }) => key === selection.choices[basis.parameters[0].key],
        )?.points
      : undefined;
  const shareValue =
    share && holdingCost !== undefined ? (selection.choices[share.key] ?? holdingCost) : undefined;
  const parameters = basis?.kind === "SUM" ? basis.parameters : [];

  function optionCost(key: string, value: string | number, basePoints?: number) {
    if (parameters.length > 1) return basePoints;
    const price = evaluateTraitPrice(
      share ? { ...trait, pricing: { ...trait.pricing, share: undefined } } : trait,
      {
        ...priceContext,
        choices: { ...selection.choices, ...(extra && { [extra.key]: 0 }), [key]: value },
      },
    );
    return price.status === "PRICED" ? price.points : basePoints;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {trait.choices?.map((choice) => {
        if (
          "when" in choice &&
          choice.when &&
          selection.choices[choice.when.key] !== choice.when.value
        )
          return null;
        if (choice.kind === "TEXT")
          return (
            <label key={choice.key} className="grid gap-1 text-sm">
              {choice.label ?? "Précision"}
              <Input
                value={selection.choices[choice.key] ?? ""}
                maxLength={250}
                onChange={(event) => update(choice.key, event.target.value)}
              />
            </label>
          );
        const options =
          choice.kind === "OPTIONS"
            ? choice.options
            : choice.kind === "RING"
              ? (choice.rings ?? Object.values(Ring)).map((ring) => ({
                  key: ring,
                  label: ringLabels[ring],
                }))
              : choice.kind === "ATTRIBUTE"
                ? Object.entries(attributeLabels)
                    .filter(([key]) => key !== "VOID")
                    .map(([key, label]) => ({ key, label }))
                : (choice.kind === "SKILL"
                    ? skills.filter(
                        ({ group, slug }) =>
                          (!choice.skillGroup || group === choice.skillGroup) &&
                          (!choice.schoolSkill || schoolSkillSlugs?.includes(slug)),
                      )
                    : affiliations
                  ).map(({ slug, name }) => ({ key: slug, label: name }));
        const label =
          choice.kind === "RING"
            ? "Anneau"
            : (choice.label ??
              (choice.kind === "ATTRIBUTE"
                ? "Trait"
                : choice.kind === "SKILL"
                  ? "Compétence"
                  : choice.kind === "AFFILIATION"
                    ? "Affiliation"
                    : "Option"));
        const priceOptions = parameters.find(({ key }) => key === choice.key)?.options;
        const available = options.flatMap((option) => {
          if (!priceOptions) return [option];
          const priceOption = priceOptions.find(({ key }) => key === option.key);
          if (!priceOption || !isTraitPriceOptionAvailable(priceOption, priceContext)) return [];
          const points = optionCost(choice.key, option.key, priceOption.points);
          return [
            {
              ...option,
              label:
                option.label === `${points} points`
                  ? `${points} XP`
                  : `${option.label} · ${points} XP`,
            },
          ];
        });
        const value = selection.choices[choice.key] ?? "";
        return (
          <Select
            key={choice.key}
            label={label}
            value={value}
            onChange={(event) => update(choice.key, event.target.value)}
          >
            <option value="">Choisir</option>
            {value && !available.some(({ key }) => key === value) && (
              <option value={value} disabled>
                Choix devenu indisponible
              </option>
            )}
            {available.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        );
      })}
      {parameters
        .filter(({ key }) => !trait.choices?.some((choice) => choice.key === key))
        .map(({ key, options }) => (
          <Select
            key={key}
            label="Variante du coût"
            value={selection.choices[key] ?? ""}
            onChange={(event) => update(key, event.target.value)}
          >
            <option value="">Choisir</option>
            {options
              .filter((option) => isTraitPriceOptionAvailable(option, priceContext))
              .map(({ key: value, points }) => (
                <option key={value} value={value}>
                  {value.replaceAll("-", " ")} · {optionCost(key, value, points)} XP
                </option>
              ))}
          </Select>
        ))}
      {basis?.kind === "RANGE" && basis.max - basis.min <= 20 ? (
        <Select
          label={basis.label ?? "Points"}
          value={selection.choices[basis.key] ?? ""}
          onChange={(event) =>
            update(basis.key, event.target.value === "" ? "" : Number(event.target.value))
          }
        >
          <option value="">Choisir</option>
          {Array.from({ length: basis.max - basis.min + 1 }, (_, index) => {
            const value = basis.min + index;
            return (
              <option key={value} value={value}>
                {value} · {optionCost(basis.key, value, value)} XP
              </option>
            );
          })}
        </Select>
      ) : (
        (basis?.kind === "RANGE" || basis?.kind === "PER_RANK") && (
          <label className="grid gap-1 text-sm">
            {basis.kind === "RANGE" ? (basis.label ?? "Points") : "Rang"}
            <Input
              type="number"
              min={basis.kind === "RANGE" ? basis.min : 1}
              max={basis.kind === "RANGE" ? basis.max : (basis.maxRank ?? 1000)}
              value={selection.choices[basis.key] ?? ""}
              onChange={(event) =>
                update(basis.key, event.target.value === "" ? "" : Number(event.target.value))
              }
            />
          </label>
        )
      )}
      {share && holdingCost !== undefined && (
        <label className="grid gap-1 text-sm">
          {share.label} (sur {holdingCost} points)
          <Input
            type="number"
            min={1}
            max={holdingCost}
            value={shareValue}
            onChange={(event) =>
              update(share.key, event.target.value === "" ? "" : Number(event.target.value))
            }
          />
          {typeof shareValue === "number" && shareValue >= 1 && shareValue <= holdingCost && (
            <small>{holdingCost - shareValue} points restent à couvrir par le groupe.</small>
          )}
        </label>
      )}
      {adjudicated && (
        <label className="grid gap-1 text-sm">
          {adjudicated.label}
          <Input
            type="number"
            min={0}
            max={1000}
            value={selection.choices[adjudicated.key] ?? 0}
            onChange={(event) => update(adjudicated.key, Number(event.target.value))}
          />
        </label>
      )}
      {extra && (
        <label className="grid gap-1 text-sm">
          {extra.label} (+{extra.points} XP par unité)
          <Input
            type="number"
            min={0}
            max={1000}
            value={selection.choices[extra.key] ?? 0}
            onChange={(event) =>
              update(extra.key, event.target.value === "" ? "" : Number(event.target.value))
            }
            onBlur={(event) => {
              if (event.target.value === "") update(extra.key, 0);
            }}
          />
        </label>
      )}
    </div>
  );
}

function TraitAgreementFields({
  selection,
  update,
}: {
  selection: TraitSelection;
  update: (agreement: TraitSelection["agreement"]) => void;
}) {
  const [note, setNote] = useState(selection.agreement?.note ?? "");
  return (
    <div className="grid gap-2 text-sm">
      <label className="grid gap-1">
        Décision du MJ
        <Input
          value={note}
          maxLength={1000}
          onChange={(event) => {
            setNote(event.target.value);
            if (selection.agreement) update(null);
          }}
        />
      </label>
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={hasTraitAgreement(selection)}
          disabled={!note.trim()}
          onChange={(event) =>
            update(event.target.checked ? { note: note.trim(), choices: selection.choices } : null)
          }
        />
        Je confirme l’accord du MJ pour ces choix.
      </label>
    </div>
  );
}

export function TraitFields({
  origins,
  catalog,
  draft,
  evaluation,
}: {
  origins: OriginCatalog;
  catalog: CreationCatalog;
  draft: CharacterDraft;
  evaluation: Evaluation;
}) {
  const { control, setValue } = useFormContext<CharacterDraft>();
  const { fields, append, remove } = useFieldArray({ control, name: "traits" });
  const [pending, setPending] = useState({ ADVANTAGE: "", DISADVANTAGE: "" });
  const getTrait = (id: string) => catalog.traits.find((trait) => trait.id === id);

  return (
    <Section title="Avantages et désavantages">
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm" aria-live="polite">
        <dt>Coût des avantages</dt>
        <dd>{evaluation.advantageSpent} XP</dd>
        <dt>Valeur des désavantages</dt>
        <dd>{evaluation.disadvantageValue} XP</dd>
        <dt>Crédit de création (plafond de {evaluation.disadvantageCreditLimit} XP)</dt>
        <dd>{evaluation.disadvantageCredit} XP</dd>
      </dl>
      {evaluation.disadvantageValue > evaluation.disadvantageCredit && (
        <p role="status" className="text-sm text-muted-foreground">
          Les désavantages au-delà du plafond restent sélectionnés. L’excédent de{" "}
          {evaluation.disadvantageValue - evaluation.disadvantageCredit} XP ne rapporte aucun XP.{" "}
          Livre de base, p. 156.
        </p>
      )}
      {draft.schoolException === "DIFFERENT_SCHOOL" && (
        <p className="text-sm">École différente · requis par l’origine</p>
      )}
      {draft.path !== "STANDARD" && (
        <p className="text-sm">Désavantage social (Rônin) · requis par l’origine</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {(["ADVANTAGE", "DISADVANTAGE"] as const).map((kind) => {
          const label = kind === "ADVANTAGE" ? "avantage" : "désavantage";
          const options = catalog.traits.filter(
            (trait) =>
              trait.kind === kind &&
              (draft.path === "STANDARD" || trait.slug !== "social-disadvantage") &&
              traitAvailability(trait, evaluation.traitContext, evaluation.traitPriceContext) ===
                "ELIGIBLE" &&
              (trait.slug !== "servant" ||
                !servantLimitIssue(
                  evaluation.traitPriceContext.statusRank,
                  draft.traits.filter(({ traitId }) => traitId === trait.id).length,
                )) &&
              (!draft.traits.some(({ traitId }) => traitId === trait.id) ||
                trait.choices?.some(
                  (choice) => "repeatableByValue" in choice && choice.repeatableByValue,
                )),
          );
          const selected = options.find(({ id }) => id === pending[kind]);
          return (
            <div key={kind} className="grid gap-2">
              <Select
                label={kind === "ADVANTAGE" ? "Avantage à ajouter" : "Désavantage à ajouter"}
                value={selected?.id ?? ""}
                onChange={(event) => setPending({ ...pending, [kind]: event.target.value })}
              >
                <option value="">Choisir</option>
                {options.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                variant="outline"
                disabled={!selected}
                onClick={() => {
                  if (!selected) return;
                  append({ traitId: selected.id, choices: {} }, { shouldFocus: false });
                  setPending({ ...pending, [kind]: "" });
                }}
              >
                Ajouter un {label}
              </Button>
            </div>
          );
        })}
      </div>
      {fields.map((field, index) => {
        const selection = draft.traits[index] ?? field;
        const priced = evaluation.pricedTraits.find(
          ({ selectionIndex }) => selectionIndex === index,
        );
        const trait = getTrait(selection.traitId);
        return (
          <article key={field.id} className="grid gap-3 border-t border-border pt-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-medium">
                {trait?.name ?? "Option devenue incompatible"}
                {priced && (
                  <span className="ml-2 text-sm text-muted-foreground">{priced.points} XP</span>
                )}
              </h3>
              <Button
                type="button"
                variant="outline"
                aria-label={`Retirer ${trait?.name ?? "cette option"}`}
                onClick={() => remove(index)}
              >
                Retirer
              </Button>
            </div>
            {trait && (
              <>
                <details className="text-sm">
                  <summary className="cursor-pointer">Description et source</summary>
                  <p className="my-1">{trait.description}</p>
                  <SourceNote source={trait.source} />
                </details>
                <TraitParameters
                  trait={trait}
                  selection={selection}
                  skills={catalog.skills}
                  affiliations={origins.affiliations}
                  priceContext={evaluation.traitPriceContext}
                  schoolSkillSlugs={evaluation.schoolSkillSlugs}
                  update={(key, value) => {
                    const choices = { ...selection.choices, [key]: value };
                    const share = trait.pricing?.share;
                    if (
                      share &&
                      trait.pricing?.basis?.kind === "SUM" &&
                      trait.pricing.basis.parameters.some((parameter) => parameter.key === key)
                    )
                      delete choices[share.key];
                    setValue(`traits.${index}.choices`, choices, { shouldDirty: true });
                    if (selection.agreement)
                      setValue(`traits.${index}.agreement`, null, { shouldDirty: true });
                  }}
                />
                {needsTraitAgreement(trait, selection.choices) && (
                  <TraitAgreementFields
                    selection={selection}
                    update={(agreement) =>
                      setValue(`traits.${index}.agreement`, agreement, { shouldDirty: true })
                    }
                  />
                )}
              </>
            )}
          </article>
        );
      })}
    </Section>
  );
}

export function SpellFields({
  catalog,
  draft,
  evaluation,
}: {
  catalog: CreationCatalog;
  draft: CharacterDraft;
  evaluation: Evaluation;
}) {
  const { setValue } = useFormContext<CharacterDraft>();
  const school = catalog.school;
  const starting = school?.spellRules;
  if (!school?.types.includes("SHUGENJA") || !starting) return null;
  function setGroup(index: number, ring: CharacterDraft["affinity"], slugs: string[]) {
    setValue("spells", { ...draft.spells, [index]: { ring, slugs } }, { shouldDirty: true });
  }

  return (
    <Section title="Sorts de départ">
      {school.affinityChoice && (
        <Select
          label={school.affinityChoice === "ANY" ? "Affinité" : "Élément de déficience hors maho"}
          value={draft.affinity}
          onChange={(event) =>
            setValue("affinity", event.target.value as CharacterDraft["affinity"], {
              shouldDirty: true,
            })
          }
        >
          <option value="">Choisir un élément</option>
          {Object.values(Ring)
            .filter((ring) => school.affinityChoice !== "CHUDA" || ring !== "VOID")
            .map((ring) => (
              <option key={ring} value={ring}>
                {ringLabels[ring]}
              </option>
            ))}
        </Select>
      )}
      <ul className="grid gap-1 text-sm">
        {starting.entries.flatMap((entry, index) =>
          entry.kind === "SPELL" ? [<li key={index}>{entry.name} · accordé</li>] : [],
        )}
      </ul>
      {starting.entries.map((entry, index) => {
        if (entry.kind === "SPELL") return null;
        if (entry.kind === "SOURCE_TEXT")
          return (
            <p key={index} className="text-sm text-destructive">
              {entry.text}
            </p>
          );
        const rings = spellRingsFor(catalog, draft, index);
        const ring =
          entry.kind === "ELEMENT_CHOICE" ? entry.ring : (draft.spells[index]?.ring ?? "");
        const selected = draft.spells[index]?.slugs ?? [];
        const candidates = eligibleSpells(
          catalog,
          draft,
          index,
          evaluation.traitSlugs,
          evaluation.honor,
        );
        return (
          <fieldset key={index} className="grid gap-2 rounded border border-border p-3">
            <legend className="px-1 text-sm font-medium">
              {entry.count}{" "}
              {entry.kind === "ELEMENT_GROUP" && entry.tradition === "MAHO"
                ? "sort(s) de maho"
                : "sort(s)"}
              {entry.kind === "ELEMENT_CHOICE"
                ? ` · ${ringLabels[entry.ring]}`
                : ` · groupe ${index + 1}`}
            </legend>
            {entry.kind === "ELEMENT_GROUP" && (
              <Select
                label="Élément du groupe"
                value={ring}
                onChange={(event) =>
                  setGroup(index, event.target.value as CharacterDraft["affinity"], selected)
                }
              >
                <option value="">Choisir un élément</option>
                {ring && !rings.includes(ring) && (
                  <option value={ring} disabled>
                    Élément devenu incompatible
                  </option>
                )}
                {rings.map((value) => (
                  <option key={value} value={value}>
                    {ringLabels[value]}
                  </option>
                ))}
              </Select>
            )}
            {Array.from({ length: entry.count }, (_, position) => {
              const value = selected[position] ?? "";
              const available = candidates.filter(
                ({ slug }) => !selected.some((other, slot) => other === slug && position !== slot),
              );
              return (
                <Select
                  label={`Sort ${position + 1}`}
                  key={position}
                  value={value}
                  disabled={!ring && !value}
                  onChange={(event) => {
                    const next = [...selected];
                    next[position] = event.target.value;
                    setGroup(index, ring, next.filter(Boolean));
                  }}
                >
                  <option value="">Choisir un sort</option>
                  {value && !available.some(({ slug }) => slug === value) && (
                    <option value={value} disabled>
                      Sort devenu incompatible
                    </option>
                  )}
                  {available.map(({ slug, name, masteryLevel }) => (
                    <option key={slug} value={slug}>
                      {name} · maîtrise {masteryLevel}
                    </option>
                  ))}
                </Select>
              );
            })}
          </fieldset>
        );
      })}
      <SourceNote source={school.source} />
    </Section>
  );
}

export function KataFields({
  catalog,
  draft,
  evaluation,
}: {
  catalog: CreationCatalog;
  draft: CharacterDraft;
  evaluation: Evaluation;
}) {
  const { setValue } = useFormContext<CharacterDraft>();
  if (!catalog.school?.types.includes("BUSHI") && !draft.katas.length) return null;
  const available = evaluation.eligibleKatas.filter(({ id }) => !draft.katas.includes(id));
  return (
    <Section title="Katas">
      {available.length ? (
        <Select
          label="Ajouter un kata"
          value=""
          onChange={(event) => {
            if (event.target.value)
              setValue("katas", [...draft.katas, event.target.value], { shouldDirty: true });
          }}
        >
          <option value="">Choisir un kata</option>
          {available.map(({ id, name, masteryLevel }) => (
            <option key={id} value={id}>
              {name} · {masteryLevel} XP
            </option>
          ))}
        </Select>
      ) : (
        <p className="text-sm text-muted-foreground">
          Aucun autre kata accessible avec les choix actuels.
        </p>
      )}
      {draft.katas.map((id) => {
        const kata = catalog.katas.find((item) => item.id === id);
        return (
          <div key={id} className="flex items-center justify-between gap-3 text-sm">
            <div>
              <p>{kata?.name ?? "Kata devenu incompatible"}</p>
              {kata && <SourceNote source={kata.source} />}
            </div>
            <Button
              type="button"
              variant="outline"
              aria-label={`Retirer ${kata?.name ?? "le kata"}`}
              onClick={() =>
                setValue(
                  "katas",
                  draft.katas.filter((value) => value !== id),
                  { shouldDirty: true },
                )
              }
            >
              Retirer
            </Button>
          </div>
        );
      })}
    </Section>
  );
}
