import type { SpellOption } from "@/rules-engine/creation/character-catalog";

export function compareSpells(
  a: Pick<SpellOption, "masteryLevel" | "name">,
  b: Pick<SpellOption, "masteryLevel" | "name">,
) {
  return a.masteryLevel - b.masteryLevel || a.name.localeCompare(b.name, "fr");
}
