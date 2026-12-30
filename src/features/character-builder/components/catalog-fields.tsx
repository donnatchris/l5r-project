"use client";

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
  type TraitPriceContext,
} from "@/rules-engine/creation/catalog-rules";
import type { CharacterDraft } from "@/rules-engine/creation/character-schema";
import { Select, attributeLabels, ringLabels } from "./fields";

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
