"use client";

import { useFormContext } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CreationCatalog } from "@/rules-engine/creation/character-catalog";
import type { CharacterDraft } from "@/rules-engine/creation/character-schema";
import {
  equipmentOptions,
  evaluateCreation,
  getSchoolSkillOptions,
  startingEquipmentFor,
} from "@/rules-engine/creation/character-rules";
import { getSkillEmphasisLimit } from "@/rules-engine/creation/skill-rules";
import { Section, Select, SourceNote, attributeLabels } from "./fields";

type Evaluation = ReturnType<typeof evaluateCreation>;

export function TrainingFields({
  catalog,
  draft,
}: {
  catalog: CreationCatalog;
  draft: CharacterDraft;
}) {
  const { setValue } = useFormContext<CharacterDraft>();
  const school = catalog.school;
  const equipment = startingEquipmentFor(catalog, draft);
  return (
    <Section title="Formation et équipement">
      {school?.techniques.length ? (
        <div className="grid gap-3">
          <h3 className="text-sm font-semibold">Techniques accordées</h3>
          {school.techniques.map((technique) => (
            <details key={technique.id} className="rounded border border-border p-3 text-sm">
              <summary className="cursor-pointer font-medium">{technique.name}</summary>
              <p className="my-2">{technique.description}</p>
              <SourceNote source={technique.source} />
            </details>
          ))}
        </div>
      ) : null}
      {school?.skillChoices.map((choice) => {
        if (choice.kind === "MANUAL")
          return (
            <p key={choice.position} className="text-sm text-destructive">
              {choice.text}
            </p>
          );
        const options = getSchoolSkillOptions(catalog, choice.position).filter(
          ({ id }) =>
            choice.kind === "EMPHASIS" || !school.grants.some((grant) => grant.skillId === id),
        );
        const values = draft.schoolSkills[choice.position] ?? [];
        const count = choice.kind === "FILTER" ? choice.count : 1;
        return (
          <div key={choice.position} className="grid gap-2 sm:grid-cols-2">
            {Array.from({ length: count }, (_, index) => {
              const selected = values[index] ?? "";
              const otherSelections = Object.entries(draft.schoolSkills)
                .filter(([position]) => Number(position) !== choice.position)
                .flatMap(([, ids]) => ids);
              const available = options.filter(
                ({ id }) =>
                  !otherSelections.includes(id) &&
                  !values.some((value, slot) => value === id && slot !== index),
              );
              return (
                <Select
                  key={index}
                  label={
                    choice.kind === "FILTER"
                      ? `Compétence d’école ${choice.position + 1}.${index + 1}`
                      : "Spécialisation d’école"
                  }
                  value={selected}
                  onChange={(event) => {
                    const next = [...values];
                    next[index] = event.target.value;
                    setValue(
                      "schoolSkills",
                      { ...draft.schoolSkills, [choice.position]: next.filter(Boolean) },
                      { shouldDirty: true },
                    );
                  }}
                >
                  <option value="">Choisir</option>
                  {selected && !available.some(({ id }) => id === selected) && (
                    <option value={selected} disabled>
                      Choix devenu incompatible
                    </option>
                  )}
                  {available.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              );
            })}
          </div>
        );
      })}
      <div className="grid gap-2">
        <h3 className="text-sm font-semibold">Équipement initial</h3>
        {equipment.items.map((item, index) => {
          const options = equipmentOptions(item);
          if (options.kind === "FIXED")
            return (
              <p key={index} className="text-sm">
                {item}
              </p>
            );
          const select = (value: string) =>
            setValue("equipment", { ...draft.equipment, [index]: value }, { shouldDirty: true });
          if (options.kind === "SELECT")
            return (
              <Select
                key={index}
                label={item}
                value={draft.equipment[index] ?? ""}
                onChange={(event) => select(event.target.value)}
              >
                <option value="">Choisir</option>
                {options.items.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </Select>
            );
          return (
            <label key={index} className="grid gap-1 text-sm">
              {item}
              <Input
                value={draft.equipment[index] ?? ""}
                maxLength={150}
                onChange={(event) => select(event.target.value)}
              />
            </label>
          );
        })}
        {Object.entries(equipment.currency).map(([name, value]) => (
          <p key={name} className="text-sm">
            {value} {name}
          </p>
        ))}
      </div>
    </Section>
  );
}

export function SkillFields({
  catalog,
  draft,
  evaluation,
}: {
  catalog: CreationCatalog;
  draft: CharacterDraft;
  evaluation: Evaluation;
}) {
  const { setValue } = useFormContext<CharacterDraft>();
  const rankById = new Map(evaluation.acquired.map(({ skill, rank }) => [skill.id, rank]));
  return (
    <Section title="Traits et compétences">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Object.entries(attributeLabels).map(([key, label]) => {
          const attribute = key as keyof typeof attributeLabels;
          const base =
            2 +
            Number(evaluation.origin.family?.bonus === attribute) +
            Number(catalog.school?.bonus === attribute);
          const selected = draft.attributes[attribute] ?? base;
          return (
            <Select
              key={attribute}
              label={label}
              value={selected}
              onChange={(event) => {
                const next = { ...draft.attributes };
                const rank = Number(event.target.value);
                if (rank === base) delete next[attribute];
                else next[attribute] = rank;
                setValue("attributes", next, { shouldDirty: true });
              }}
            >
              {selected < base && (
                <option value={selected} disabled>
                  Rang {selected} incompatible
                </option>
              )}
              {Array.from({ length: 11 - base }, (_, index) => {
                const rank = base + index;
                return (
                  <option key={rank} value={rank}>
                    {rank}
                    {index === 0 ? " · rang initial" : ""}
                  </option>
                );
              })}
            </Select>
          );
        })}
      </div>
      {evaluation.acquired.length > 0 && (
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {evaluation.acquired.map(({ skill, rank, emphasisIds }) => (
            <li key={skill.id}>
              {skill.name} {rank}
              {emphasisIds.length
                ? ` · ${skill.emphases
                    .filter(({ id }) => emphasisIds.includes(id))
                    .map(({ name }) => name)
                    .join(", ")}`
                : ""}
            </li>
          ))}
        </ul>
      )}
      <Select
        label="Acheter ou augmenter une compétence"
        value=""
        onChange={(event) => {
          const skillId = event.target.value;
          if (skillId)
            setValue(
              "skills",
              [...draft.skills, { skillId, rank: (evaluation.grantedRanks.get(skillId) ?? 0) + 1 }],
              { shouldDirty: true },
            );
        }}
      >
        <option value="">Choisir une compétence</option>
        {catalog.skills
          .filter(
            ({ id }) =>
              !draft.skills.some(({ skillId }) => skillId === id) &&
              (evaluation.grantedRanks.get(id) ?? 0) < 10,
          )
          .map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
      </Select>
      {draft.skills.map((purchase, index) => {
        const skill = catalog.skills.find(({ id }) => id === purchase.skillId);
        const base = evaluation.grantedRanks.get(purchase.skillId) ?? 0;
        return (
          <div key={purchase.skillId} className="flex items-end gap-3">
            <div className="flex-1">
              <Select
                label={skill?.name ?? "Compétence incompatible"}
                value={purchase.rank}
                onChange={(event) =>
                  setValue(
                    "skills",
                    draft.skills.map((row, i) =>
                      i === index ? { ...row, rank: Number(event.target.value) } : row,
                    ),
                    { shouldDirty: true },
                  )
                }
              >
                {purchase.rank <= base && (
                  <option value={purchase.rank} disabled>
                    Rang devenu incompatible
                  </option>
                )}
                {Array.from({ length: 10 - base }, (_, i) => (
                  <option key={i} value={base + i + 1}>
                    {base + i + 1}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              type="button"
              variant="outline"
              aria-label={`Retirer l’achat de ${skill?.name ?? "compétence"}`}
              onClick={() =>
                setValue(
                  "skills",
                  draft.skills.filter((_, i) => i !== index),
                  { shouldDirty: true },
                )
              }
            >
              Retirer
            </Button>
          </div>
        );
      })}
      <Select
        label="Acheter une spécialisation"
        value=""
        onChange={(event) => {
          const selected = catalog.skills
            .flatMap(({ id, emphases }) =>
              emphases.map((emphasis) => ({ skillId: id, emphasisId: emphasis.id })),
            )
            .find(({ emphasisId }) => emphasisId === event.target.value);
          if (selected) setValue("emphases", [...draft.emphases, selected], { shouldDirty: true });
        }}
      >
        <option value="">Choisir une spécialisation</option>
        {catalog.skills.map((skill) => {
          const used =
            evaluation.acquired.find(({ skill: acquired }) => acquired.id === skill.id)
              ?.emphasisIds ?? [];
          if (used.length >= getSkillEmphasisLimit(rankById.get(skill.id) ?? 0)) return null;
          return skill.emphases
            .filter(
              ({ id }) =>
                !used.includes(id) && !draft.emphases.some(({ emphasisId }) => emphasisId === id),
            )
            .map(({ id, name }) => (
              <option value={id} key={id}>
                {skill.name} · {name}
              </option>
            ));
        })}
      </Select>
      {draft.emphases.map(({ skillId, emphasisId }, index) => {
        const name = catalog.skills
          .find(({ id }) => id === skillId)
          ?.emphases.find(({ id }) => id === emphasisId)?.name;
        return (
          <div key={emphasisId} className="flex items-center justify-between gap-3 text-sm">
            {name ?? "Spécialisation incompatible"}
            <Button
              type="button"
              variant="outline"
              aria-label={`Retirer la spécialisation ${name ?? ""}`}
              onClick={() =>
                setValue(
                  "emphases",
                  draft.emphases.filter((_, i) => i !== index),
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
