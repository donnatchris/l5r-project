import { ringLabels } from "@/features/character-builder/components/fields";
import type { CharacterTraitSubtype, Ring } from "@/generated/prisma/enums";

import { compareByRank } from "../character-sheet/acquisition-order";

export const subtypes = {
  PHYSICAL: "Physique",
  MENTAL: "Mental",
  SOCIAL: "Social",
  MATERIAL: "Matériel",
  SPIRITUAL: "Spirituel",
  VARIES: "Variable",
} satisfies Record<CharacterTraitSubtype, string>;

export function normalizeSearch(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export type Searchable = {
  name: string;
  subtype?: CharacterTraitSubtype;
  ring?: Ring;
  rings?: Ring[];
  masteryLevel?: number;
  schoolRank?: number;
  rank?: number | null;
  schoolName?: string;
  subtitle?: string;
  facts?: Record<string, string | null | undefined>;
};

export function elementsOf(item: Searchable) {
  return item.rings ?? (item.ring ? [item.ring] : []);
}

export function catalogDetails(item: Searchable) {
  const rank = item.schoolRank ?? item.rank;
  return [
    item.schoolName,
    ...elementsOf(item).map((r) => ringLabels[r]),
    item.masteryLevel != null && "Maîtrise " + item.masteryLevel,
    rank != null && "Rang " + rank,
    item.subtitle,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function filterCatalog<T extends Searchable>(
  options: T[],
  query: string,
  tab?: Ring | CharacterTraitSubtype,
) {
  const search = normalizeSearch(query.trim());
  return options
    .filter(
      (item) =>
        (!tab || item.subtype === tab || elementsOf(item).some((ring) => ring === tab)) &&
        (!search ||
          normalizeSearch(item.name + " " + catalogDetails(item)).includes(search) ||
          Object.entries(item.facts ?? {}).some(
            ([label, value]) => value && normalizeSearch(label + " " + value).includes(search),
          )),
    )
    .sort(compareByRank);
}
