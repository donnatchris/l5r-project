// Server-side catalogue. Send only the character's acquired profiles to the sheet.
import { z } from "zod";
import profiles from "../../prisma/data/l5r-4e-core/combat-actions.json";
import spells from "../../prisma/data/l5r-4e-core/fr/spells.json";
import techniques from "../../prisma/data/l5r-4e-core/fr/techniques.json";
import kihos from "../../prisma/data/l5r-4e-core/fr/kihos.json";
import katas from "../../prisma/data/l5r-4e-core/fr/katas.json";
import tattoos from "../../prisma/data/l5r-4e-core/fr/tattoos.json";
import traits from "../../prisma/data/l5r-4e-core/fr/character-traits.json";
import { combatActionSchema, type CombatAction } from "./combat-actions";

const entry = z.object({
  id: z.string(),
  sourcebookId: z.literal("l5r-4e-core"),
  name: z.string().min(1),
  description: z.string().min(1),
  sourcePageStart: z.int().optional(),
  sourcePageEnd: z.int().optional(),
  sourcePage: z.int().optional(),
  schoolId: z.string().optional(),
  range: z.string().optional(),
  areaOfEffect: z.string().optional(),
  duration: z.string().optional(),
  raises: z.string().optional(),
});
const entries = new Map(
  [...spells, ...techniques, ...kihos, ...katas, ...tattoos, ...traits].map((row) => [row.id, row]),
);
const actions = combatActionSchema
  .array()
  .refine(
    (rows) => new Set(rows.map((r) => r.id)).size === rows.length,
    "Identifiant de combat en double",
  )
  .parse(profiles)
  .map((profile) => {
    const row = entry.parse(entries.get(profile.id));
    if ((row.sourcePageStart ?? row.sourcePage) !== profile.page)
      throw new Error("Page incorrecte • " + profile.id);
    if (
      (profile.kind === "spell" && !row.range) ||
      (profile.kind === "kiho" && !profile.id.startsWith("l5r-4e-core-kiho-"))
    )
      throw new Error("Source de combat incompatible • " + profile.id);
    if ("special" in profile && (profile.special === "halfHonor" || profile.special === "ambush"))
      row.description +=
        "\nConvention de la table · arrondir le demi-rang à l’entier le plus proche, vers le haut en cas d’égalité.";
    const details = row.range
      ? [
          "Portée · " + row.range,
          "Zone · " + row.areaOfEffect,
          "Durée · " + row.duration,
          "Augmentations · " + row.raises,
        ].join("\n") + "\n"
      : "";
    return {
      ...profile,
      book: "Livre de base",
      name: row.name,
      description: details + row.description,
      schoolId: row.schoolId,
      endPage: row.sourcePageEnd,
    };
  });
export function coreCombatActions(
  ids: Iterable<string>,
  traits?: { id: string; choices: Record<string, unknown> }[],
): CombatAction[] {
  const known = new Set(ids);
  return actions.filter((a) => {
    if (!known.has(a.id)) return false;
    if (!("choice" in a) || !a.choice) return true;
    const { key, value } = a.choice;
    return traits?.some((t) => t.id === a.id && t.choices[key] === value);
  });
}
