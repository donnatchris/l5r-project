import type { StartingSpells } from "@/rules-engine/creation/catalog-schemas";
import { remainingStartingSpellChoices } from "@/rules-engine/creation/character-rules";
import type { CharacterDraft } from "@/rules-engine/creation/character-schema";

export function remainingCreationChoices({
  startingSpells,
  kihos,
  tattooSteps,
  tattoos,
}: {
  startingSpells?: { school: { spellRules: StartingSpells }; choices: CharacterDraft["spells"] };
  kihos?: { insightRank?: number; remaining: number }[];
  tattooSteps?: { insightRank: number | null }[];
  tattoos?: { schoolRank: number; remaining: number }[];
}) {
  const spells = startingSpells
    ? remainingStartingSpellChoices(startingSpells.school.spellRules, startingSpells.choices)
    : 0;
  const kihoCount = kihos?.reduce(
    (total, group) => total + (group.insightRank === 1 ? group.remaining : 0),
    0,
  );
  const tattooCount = tattooSteps?.some((step) => step.insightRank === 1)
    ? tattoos?.find((group) => group.schoolRank === 1)?.remaining
    : 0;

  const choices = [];
  if (spells) choices.push(`${spells} sort${spells > 1 ? "s" : ""}`);
  if (kihoCount) choices.push(`${kihoCount} kiho`);
  if (tattooCount && tattooCount > 0)
    choices.push(`${tattooCount} tatouage${tattooCount > 1 ? "s" : ""}`);
  return new Intl.ListFormat("fr").format(choices);
}
