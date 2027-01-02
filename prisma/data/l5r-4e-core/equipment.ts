import { isDeepStrictEqual } from "node:util";
import { equipmentSchema } from "../../../src/rules-engine/equipment-schema";
import raw from "./equipment.json";
import french from "./fr/equipment.json";
import skills from "./skills.json";

function technical(value: unknown) {
  return JSON.parse(
    JSON.stringify(value, (k, v) =>
      ["name", "description", "priceText", "specialRules", "groupRules", "sourceNote"].includes(k)
        ? undefined
        : v,
    ),
  );
}
const english = equipmentSchema.array().parse(raw);
const translated = equipmentSchema.array().parse(french);
if (!isDeepStrictEqual(technical(english), technical(translated)))
  throw new Error("Équipement VO/VF divergent.");
const slugs = new Set(translated.map((x) => x.slug));
if (slugs.size !== translated.length) throw new Error("Doublon dans le catalogue d’équipement.");
export const equipmentRows = translated.map(
  ({
    id,
    slug,
    name,
    description,
    category,
    sourcebookId,
    sourcePageStart,
    sourcePageEnd,
    ...profile
  }) => {
    if (id !== sourcebookId + "-equipment-" + slug)
      throw new Error("Identifiant invalide : " + slug);
    for (const a of profile.rules?.attacks ?? []) {
      const skill = skills.find((s) => s.slug === a.skillSlug);
      if (!skill || a.attributes.some((t) => !skill.usualAttributes.some((a) => a === t)))
        throw new Error("Compétence invalide : " + slug);
    }
    for (const option of profile.rules?.options ?? [])
      for (const ref of [option.equipmentSlug, ...(option.contents ?? [])])
        if (ref && !slugs.has(ref)) throw new Error("Objet inconnu : " + ref);
    return {
      id,
      slug,
      name,
      description,
      category,
      sourcebookId,
      sourcePageStart,
      sourcePageEnd: sourcePageEnd ?? null,
      profile,
    };
  },
);
