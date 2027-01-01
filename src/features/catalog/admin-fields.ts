import type { Prisma } from "@/generated/prisma/client";
import { attributeLabels, ringLabels } from "../character-builder/components/fields";
import { affiliations, schoolTypes, schoolCategories, skillCategories } from "./queries";
import { subtypes } from "./catalog-order";
import { checks, forms, multi, type Target } from "./admin-schema";
import { readEntry } from "./admin-service";

type Choice = { id: string; name: string };
export type Field = {
  key: string;
  label: string;
  value: string | string[];
  required: boolean;
  type: "text" | "number" | "checkbox" | "textarea" | "select" | "multiple";
  choices?: Choice[];
};

function choices(labels: Record<string, string>) {
  return Object.entries(labels).map(([id, name]) => ({ id, name }));
}

export async function editorFields(db: Prisma.TransactionClient, target: Target): Promise<Field[]> {
  const category = target.category;
  const shape = forms[category].shape;
  const lookup = { select: { id: true, name: true }, orderBy: { name: "asc" } } as const;
  const [row, books, clans, schools] = await Promise.all([
    readEntry(db, target),
    "sourcebookId" in shape ? db.sourcebook.findMany(lookup) : [],
    "affiliationId" in shape || "affiliationIds" in shape ? db.affiliation.findMany(lookup) : [],
    "schoolId" in shape || "schoolIds" in shape ? db.school.findMany(lookup) : [],
  ]);
  const options: Record<string, Choice[]> = {
    sourcebookId: books,
    schoolId: schools,
    schoolIds: schools,
    affiliationId: clans,
    affiliationIds: clans,
    kind: choices(
      category === "clans"
        ? affiliations
        : { LINEAGE: "Lignée", MONASTIC_ORDER: "Ordre monastique" },
    ),
    bonus: choices(attributeLabels),
    usualAttributes: choices(attributeLabels),
    category: choices(category === "ecoles" ? schoolCategories : skillCategories),
    types: choices(schoolTypes),
    subtype: choices(subtypes),
    ring: choices(ringLabels),
    rings: choices(ringLabels),
    group: choices({
      ARTISAN: "Art",
      CRAFT: "Artisanat",
      GAMES: "Jeux",
      LORE: "Connaissance",
      PERFORM: "Spectacle",
      WEAPONS: "Armes",
    }),
    emphasisMode: choices({ OPEN: "Libres", LISTED: "Sur liste", UNSPECIFIED: "Non précisées" }),
    schoolAccess: choices({
      ANY_BUSHI: "Toutes les écoles de bushi",
      LISTED_SCHOOLS: "Écoles sur liste",
    }),
    tradition: choices({ SHUGENJA: "Shugenja", MAHO: "Mahō" }),
    type: choices({
      INTERNAL: "Interne",
      MARTIAL: "Martial",
      MYSTICAL: "Mystique",
      KHARMIC: "Karmique",
    }),
    mode: choices({
      ROUNDS: "2 × rang d’école en rounds",
      HOUR: "1 heure",
      HOURS_PER_RANK: "1 heure par rang",
      DAY_OR_STOP: "Comme le Mille-pattes",
      PERMANENT: "Permanent",
      OCEAN: "Comme l’Océan",
      PHOENIX: "Comme le Phénix",
    }),
  };
  return Object.entries(shape).map(([key, schema]) => {
    const raw = row[key];
    const type = checks.has(key)
      ? "checkbox"
      : multi.has(key)
        ? "multiple"
        : options[key]
          ? "select"
          : ["description", "context", "special", "summary", "raises"].includes(key)
            ? "textarea"
            : [
                  "rank",
                  "sourcePage",
                  "sourcePageStart",
                  "sourcePageEnd",
                  "masteryLevel",
                  "basePoints",
                  "startingHonor",
                ].includes(key)
              ? "number"
              : "text";
    return {
      key,
      label: schema.description ?? key,
      type,
      choices: options[key],
      required: !schema.safeParse(type === "multiple" ? [] : "").success && type !== "checkbox",
      value: Array.isArray(raw)
        ? key === "keywords"
          ? raw.join(", ")
          : raw.map(String)
        : String(
            raw ?? (key === "sourcebookId" && !target.id && books.length === 1 ? books[0].id : ""),
          ),
    };
  });
}
