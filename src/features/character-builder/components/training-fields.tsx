"use client";

import { useFormContext } from "react-hook-form";

import { ChoiceCards } from "./choice-cards";
import type { Equipment } from "@/rules-engine/equipment-schema";
import { Ring } from "@/generated/prisma/enums";
import type { CreationCatalog } from "@/rules-engine/creation/character-catalog";
import type { CharacterDraft } from "@/rules-engine/creation/character-schema";
import {
  equipmentOptions,
  getSchoolSkillOptions,
  startingEquipmentFor,
} from "@/rules-engine/creation/character-rules";
import { equipmentFacts } from "@/features/catalog/equipment-details";
import { ringLabels, Section } from "./fields";

export function TrainingFields({
  catalog,
  draft,
}: {
  catalog: Pick<CreationCatalog, "school" | "skills" | "equipmentProfiles">;
  draft: CharacterDraft;
}) {
  const { setValue } = useFormContext<CharacterDraft>();
  const school = catalog.school;
  const equipment = startingEquipmentFor(catalog, draft);
  const choices = equipment.items.map((item) => equipmentOptions(item, catalog.equipmentProfiles));
  const hasEquipmentChoices = choices.some(Boolean);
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
            const options = choices[index];
            if (!options) return null;
            const selected = options.find(
              (o) => o.value.toLowerCase() === draft.equipment[index]?.toLowerCase(),
            );
            return (
              <div key={index} className="grid gap-2 text-sm">
                <label className="grid gap-1 font-medium">
                  {item}
                  <select
                    required
                    className="w-full rounded-md border bg-background p-2"
                    value={selected?.value ?? ""}
                    onChange={(event) =>
                      setValue(
                        "equipment",
                        { ...draft.equipment, [index]: event.target.value },
                        { shouldDirty: true },
                      )
                    }
                  >
                    <option value="">
                      {options.length
                        ? "Choisir un équipement…"
                        : "Aucun équipement compatible dans les livres autorisés"}
                    </option>
                    {options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                {selected && (
                  <EquipmentDetails profile={selected.profile} skills={catalog.skills} />
                )}
              </div>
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

function EquipmentDetails({
  profile,
  skills,
}: {
  profile: Equipment;
  skills: CreationCatalog["skills"];
}) {
  const facts = equipmentFacts(profile, skills);
  return (
    <div className="grid gap-2 rounded-md border bg-muted/40 p-3 leading-relaxed">
      <div className="flex flex-wrap justify-between gap-2">
        <strong>{profile.name}</strong>
        <span>{profile.priceText}</span>
      </div>
      {Object.entries(facts).map(([label, value]) => (
        <p key={label}>
          <strong>{label}</strong> · {value}
        </p>
      ))}
      {profile.specialRules && <p>{profile.specialRules}</p>}
      <details>
        <summary className="cursor-pointer font-medium">Description et règles générales</summary>
        <p className="mt-2">{profile.description}</p>
        {profile.groupRules && (
          <p className="mt-2">
            {profile.groupRules} (p. {profile.groupSourcePageStart})
          </p>
        )}
        {profile.sourceNote}
      </details>
      <small>
        {profile.sourcebookId === "l5r-4e-core" ? "Livre de base" : profile.sourcebookId}, p.{" "}
        {profile.sourcePageStart}
        {profile.sourcePageEnd && "–" + profile.sourcePageEnd}
      </small>
    </div>
  );
}
