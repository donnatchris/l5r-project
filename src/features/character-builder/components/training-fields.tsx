"use client";

import { useFormContext } from "react-hook-form";

import { ChoiceCards } from "./choice-cards";
import { Input } from "@/components/ui/input";
import { Ring } from "@/generated/prisma/enums";
import type { CreationCatalog } from "@/rules-engine/creation/character-catalog";
import type { CharacterDraft } from "@/rules-engine/creation/character-schema";
import {
  equipmentOptions,
  getSchoolSkillOptions,
  startingEquipmentFor,
} from "@/rules-engine/creation/character-rules";
import { ringLabels, Section } from "./fields";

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
          <div key={choice.position} className="grid gap-4">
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
                <ChoiceCards
                  compact
                  key={index}
                  label={
                    choice.kind === "FILTER"
                      ? `Compétence d’école ${choice.position + 1}.${index + 1}`
                      : "Spécialisation d’école"
                  }
                  value={selected}
                  options={available}
                  onChange={(id) => {
                    const next = [...values];
                    next[index] = id;
                    setValue(
                      "schoolSkills",
                      { ...draft.schoolSkills, [choice.position]: next.filter(Boolean) },
                      { shouldDirty: true },
                    );
                  }}
                />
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
                <ChoiceCards
                  compact
                  key={index}
                  label={item}
                  value={draft.equipment[index] ?? ""}
                  options={options.items.map((name) => ({ id: name, name }))}
                  onChange={select}
                />
              );
            return (
              <label key={index} className="grid gap-1 text-sm">
                {item}
                <Input
                  value={draft.equipment[index] ?? ""}
                  required
                  maxLength={150}
                  onChange={(event) => select(event.target.value)}
                />
              </label>
            );
          })}
        </div>
      )}
      {school?.affinityChoice && (
        <ChoiceCards
          compact
          label={
            school.affinityChoice === "ANY"
              ? "Affinité de l’école"
              : "Élément de déficience hors mahō"
          }
          value={draft.affinity}
          onChange={(ring) => setValue("affinity", ring)}
          options={Object.values(Ring)
            .filter((ring) => school.affinityChoice !== "CHUDA" || ring !== "VOID")
            .map((ring) => ({ id: ring, name: ringLabels[ring] }))}
        />
      )}
    </Section>
  );
}
