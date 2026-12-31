import { ringLabels } from "@/features/character-builder/components/fields";
import type { SpellOption } from "@/rules-engine/creation/character-catalog";

export function compareSpells(
  a: Pick<SpellOption, "masteryLevel" | "name">,
  b: Pick<SpellOption, "masteryLevel" | "name">,
) {
  return a.masteryLevel - b.masteryLevel || a.name.localeCompare(b.name, "fr");
}

export function normalizeSearch(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function filterSpells<T extends Pick<SpellOption, "name" | "rings" | "masteryLevel">>(
  options: T[],
  query: string,
) {
  const search = normalizeSearch(query.trim());
  return options
    .filter((spell) =>
      normalizeSearch(
        [
          spell.name,
          ...spell.rings.map((r) => ringLabels[r]),
          "Maîtrise " + spell.masteryLevel,
        ].join(" "),
      ).includes(search),
    )
    .sort(compareSpells);
}
