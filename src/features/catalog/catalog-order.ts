import { ringLabels } from "@/features/character-builder/components/fields";
import type { Equipment } from "@/rules-engine/equipment-schema";
import type { CharacterTraitSubtype, Ring, SkillCategory } from "@/generated/prisma/enums";

import { compareByRank } from "../character-sheet/acquisition-order";

export const subtypes = {
  PHYSICAL: "Physique",
  MENTAL: "Mental",
  SOCIAL: "Social",
  MATERIAL: "Matériel",
  SPIRITUAL: "Spirituel",
  VARIES: "Variable",
} satisfies Record<CharacterTraitSubtype, string>;

export function traitSubtitle(trait: {
  subtype: CharacterTraitSubtype;
  basePoints: number | null;
}) {
  const points = trait.basePoints;
  return (
    subtypes[trait.subtype] +
    (points == null ? "" : ` · Base de ${points} pt${points > 1 ? "s" : ""}`)
  );
}

export function normalizeSearch(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export type Searchable = {
  name: string;
  category?: Equipment["category"] | SkillCategory | null;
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

export function catalogRanks(options: Searchable[]) {
  const ranks = new Set(options.map(({ rank }) => rank));
  return [...ranks]
    .filter((rank) => rank !== undefined)
    .sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
}

export type CatalogFilter =
  Equipment["category"] | Ring | SkillCategory | CharacterTraitSubtype | number | "UNRANKED";

function matchesTab(item: Searchable, tab?: CatalogFilter) {
  if (tab === undefined) return true;
  if (typeof tab === "number") return item.rank === tab;
  if (tab === "UNRANKED") return item.rank === null;
  return (
    item.category === tab || item.subtype === tab || elementsOf(item).some((ring) => ring === tab)
  );
}

export function filterCatalog<T extends Searchable>(
  options: T[],
  query: string,
  tab?: CatalogFilter,
) {
  const search = normalizeSearch(query.trim());
  return options
    .filter(
      (item) =>
        matchesTab(item, tab) &&
        (!search ||
          normalizeSearch(item.name + " " + catalogDetails(item)).includes(search) ||
          Object.entries(item.facts ?? {}).some(
            ([label, value]) => value && normalizeSearch(label + " " + value).includes(search),
          )),
    )
    .sort(compareByRank);
}
