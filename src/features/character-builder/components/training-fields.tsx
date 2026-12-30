"use client";

import { useFormContext } from "react-hook-form";

import { Input } from "@/components/ui/input";
import { Ring } from "@/generated/prisma/enums";
import type { CreationCatalog } from "@/rules-engine/creation/character-catalog";
import type { CharacterDraft } from "@/rules-engine/creation/character-schema";
import {
  equipmentOptions,
  getSchoolSkillOptions,
  startingEquipmentFor,
} from "@/rules-engine/creation/character-rules";
import { ringLabels, Section, Select } from "./fields";

export function TrainingFields({
  catalog,
  draft,
}: {
  catalog: Pick<CreationCatalog, "school" | "skills">;
  draft: CharacterDraft;
}) {
  const { setValue } = useFormContext<CharacterDraft>();
  const school = catalog.school;
  const equipment = startingEquipmentFor(catalog, draft);
  const hasEquipmentChoices = equipment.items.some(
    (item) => equipmentOptions(item).kind !== "FIXED",
  );
  if (!school?.affinityChoice && !school?.skillChoices.length && !hasEquipmentChoices) return null;

  return (
    <Section title="Choix accordés par la formation">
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
      {hasEquipmentChoices && (
        <div className="grid gap-4">
          {equipment.items.map((item, index) => {
            const options = equipmentOptions(item);
            if (options.kind === "FIXED") return null;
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
        </div>
      )}
      {school?.affinityChoice && (
        <Select
          label={
            school.affinityChoice === "ANY"
              ? "Affinité de l’école"
              : "Élément de déficience hors mahō"
          }
          value={draft.affinity}
          onChange={(event) =>
            setValue("affinity", event.target.value as CharacterDraft["affinity"])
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
    </Section>
  );
}
