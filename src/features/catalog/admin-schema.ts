import { z } from "zod";
import {
  AffiliationKind,
  Attribute,
  CharacterTraitSubtype,
  FamilyKind,
  KataSchoolAccess,
  KihoType,
  Ring,
  SchoolCategory,
  SchoolType,
  SkillCategory,
  SkillEmphasisMode,
  SkillGroup,
  SpellTradition,
} from "@/generated/prisma/enums";
import type { Category } from "./categories";

const text = z.string().trim().min(1).max(50000);
const id = text.max(160);
const optionalText = z
  .string()
  .trim()
  .max(50000)
  .transform((v) => v || null);
const number = z
  .string()
  .trim()
  .min(1)
  .pipe(z.coerce.number<string>().int().positive().max(2147483647));
const flag = z.enum(["on", "off"]).transform((v) => v === "on");
const optional = <T extends z.ZodType>(schema: T) =>
  z.union([z.literal("").transform(() => null), schema]);
const list = <T extends z.ZodType>(schema: T) =>
  z
    .array(schema)
    .max(500)
    .refine((a) => new Set(a).size === a.length);
const common = { name: text.max(300).describe("Nom"), description: text.describe("Description") };
const playable = flag.describe("Jouable");
const book = id.describe("Livre source");
const page = number.describe("Page");
const printed = {
  ...common,
  sourcebookId: book,
  sourcePageStart: page,
  sourcePageEnd: optional(number).describe("Dernière page"),
};
const bonus = optional(z.enum(Attribute)).describe("Bonus");
const masteryLevel = number.describe("Maîtrise");
const ring = z.enum(Ring).describe("Élément");
const trait = z.object({
  ...printed,
  subtype: z.enum(CharacterTraitSubtype).describe("Type"),
  basePoints: optional(
    z.string().trim().min(1).pipe(z.coerce.number<string>().int().nonnegative().max(2147483647)),
  ).describe("Points de base"),
});

export const forms = {
  clans: z.object({
    ...common,
    description: optionalText.describe("Description"),
    kind: z.enum(AffiliationKind).describe("Type"),
    summary: optionalText.describe("Résumé"),
    motto: optionalText.describe("Devise"),
    primaryColor: optional(z.string().regex(/^#[0-9a-f]{6}$/i)).describe(
      "Couleur principale (#RRGGBB)",
    ),
    playable,
  }),
  familles: z.object({
    ...common,
    description: optionalText.describe("Description"),
    kind: z.enum(FamilyKind).describe("Type de famille"),
    affiliationId: id.describe("Affiliation"),
    bonus,
    context: optionalText.describe("Contexte"),
    playable,
    sourcebookId: book,
    sourcePage: page,
  }),
  ecoles: z.object({
    ...printed,
    category: z.enum(SchoolCategory).describe("Catégorie"),
    types: list(z.enum(SchoolType)).describe("Types d’école"),
    affiliationIds: list(id).describe("Affiliations"),
    bonus,
    startingHonor: optional(
      z
        .string()
        .regex(/^\d{1,2}([.,]\d)?$/)
        .transform((v) => Number(v.replace(",", "."))),
    ).describe("Honneur initial"),
    special: optionalText.describe("Particularités"),
    playable,
  }),
  competences: z.object({
    ...printed,
    originalName: text.describe("Nom original"),
    category: optional(z.enum(SkillCategory)).describe("Catégorie"),
    group: optional(z.enum(SkillGroup)).describe("Groupe"),
    usualAttributes: list(z.enum(Attribute)).describe("Traits habituels"),
    emphasisMode: z.enum(SkillEmphasisMode).describe("Spécialisations"),
    social: flag.describe("Sociale"),
    lowUse: flag.describe("Usage dégradant"),
  }),
  avantages: trait,
  desavantages: trait,
  techniques: z.object({
    ...common,
    schoolId: id.describe("École"),
    rank: optional(number).describe("Rang"),
    sourcebookId: optional(id).describe("Livre source"),
    sourcePage: optional(number).describe("Page"),
  }),
  sorts: z.object({
    ...printed,
    tradition: z.enum(SpellTradition).describe("Tradition"),
    rings: list(z.enum(Ring))
      .refine((v) => v.length > 0)
      .describe("Éléments"),
    masteryLevel,
    keywords: z
      .string()
      .max(2000)
      .transform((v) =>
        v
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean),
      )
      .describe("Mots-clés séparés par des virgules"),
    range: text.describe("Portée"),
    areaOfEffect: text.describe("Zone d’effet"),
    duration: text.describe("Durée"),
    raises: text.describe("Augmentations"),
    castingTime: optionalText.describe("Temps d’incantation"),
  }),
  katas: z.object({
    ...printed,
    ring,
    masteryLevel,
    schoolAccess: z.enum(KataSchoolAccess).describe("Accès"),
    schoolIds: list(id).describe("Écoles autorisées"),
  }),
  kihos: z.object({
    ...printed,
    ring,
    masteryLevel,
    type: z.enum(KihoType).describe("Type"),
    atemi: flag.describe("Atemi"),
  }),
  tatouages: z.object({
    ...common,
    sourcebookId: book,
    sourcePage: page,
    mode: z
      .enum(["ROUNDS", "HOUR", "HOURS_PER_RANK", "DAY_OR_STOP", "PERMANENT", "OCEAN", "PHOENIX"])
      .describe("Fonctionnement"),
  }),
} satisfies Record<Exclude<Category["slug"], "equipement">, z.ZodObject>;

export type Slug = keyof typeof forms;
export const targetSchema = z.strictObject({
  category: z.enum(Object.keys(forms) as Slug[]),
  id: id.nullable(),
});
export type Target = z.infer<typeof targetSchema>;
export const multi = new Set(["types", "rings", "usualAttributes", "schoolIds", "affiliationIds"]);
export const checks = new Set(["playable", "social", "lowUse", "atemi"]);
export class CatalogError extends Error {}

export function parseEntry<C extends Slug>(
  category: C,
  form: FormData,
): z.output<(typeof forms)[C]> {
  const schema = forms[category];
  const shape: Record<string, z.ZodType> = schema.shape;
  const data = Object.fromEntries(
    Object.keys(shape).map((key) => [
      key,
      multi.has(key) ? form.getAll(key) : (form.get(key) ?? (checks.has(key) ? "off" : "")),
    ]),
  );
  const result = schema.safeParse(data);
  if (!result.success) {
    const key = String(result.error.issues[0]?.path[0]);
    throw new CatalogError("Champ manquant ou incorrect — " + (shape[key]?.description ?? key));
  }
  const row = result.data;
  if (
    "sourcePageEnd" in row &&
    row.sourcePageEnd != null &&
    row.sourcePageEnd < row.sourcePageStart
  )
    throw new CatalogError("La dernière page précède la première.");
  if ("schoolAccess" in row && (row.schoolAccess === "LISTED_SCHOOLS") !== !!row.schoolIds.length)
    throw new CatalogError(
      "Sélectionnez des écoles uniquement pour un accès sur liste, avec au moins une école.",
    );
  return row as z.output<(typeof forms)[C]>;
}
