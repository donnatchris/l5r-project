import { z } from "zod";

import {
  Attribute,
  Ring,
  SchoolType,
  SkillGroup,
  SpellTradition,
} from "../../generated/prisma/enums";

const text = z.string().trim().min(1);
const key = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const count = z.int().positive();
const points = z.int().nonnegative();

export const startingSpellsSchema = z.strictObject({
  text,
  entries: z
    .array(
      z.discriminatedUnion("kind", [
        z.strictObject({ kind: z.literal("SPELL"), name: text, spellSlug: key.optional() }),
        z.strictObject({
          kind: z.literal("ELEMENT_CHOICE"),
          count,
          ring: z.enum(Ring),
        }),
        z.strictObject({
          kind: z.literal("ELEMENT_GROUP"),
          key,
          count,
          tradition: z.enum(SpellTradition).optional(),
          distinctFrom: z.array(key).optional(),
          nonDeficient: z.literal(true).optional(),
        }),
        z.strictObject({ kind: z.literal("SOURCE_TEXT"), text }),
      ]),
    )
    .nonempty(),
});

const selectedOptionSchema = z.strictObject({ key, value: key });

const priceBasisSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("SUM"),
    parameters: z
      .array(
        z.strictObject({
          key,
          options: z
            .array(
              z.strictObject({
                key,
                points,
                affiliationSlugs: z.array(key).nonempty().optional(),
                familyProfileSlugs: z.array(key).nonempty().optional(),
              }),
            )
            .nonempty(),
        }),
      )
      .nonempty(),
  }),
  z
    .strictObject({
      kind: z.literal("RANGE"),
      key,
      label: text.optional(),
      min: points,
      max: points,
    })
    .refine(({ min, max }) => min <= max, "Invalid price range."),
  z.strictObject({
    kind: z.literal("PER_RANK"),
    key,
    points: count,
    maxRank: count.optional(),
  }),
  z.strictObject({ kind: z.literal("STATUS_RANK"), target: z.enum(["SELF", "OTHER"]) }),
  z.strictObject({ kind: z.literal("MANUAL") }),
]);

const priceConditionSchema = z
  .strictObject({
    affiliationSlugs: z.array(key).nonempty().optional(),
    schoolTypes: z.array(z.enum(SchoolType)).nonempty().optional(),
    option: selectedOptionSchema.optional(),
  })
  .refine(({ affiliationSlugs, schoolTypes, option }) => affiliationSlugs || schoolTypes || option);

const priceModifierSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("SET"), when: priceConditionSchema, points }),
  z.strictObject({
    kind: z.literal("ADJUST"),
    when: priceConditionSchema,
    delta: z.int(),
    minPoints: points.optional(),
  }),
]);

export const traitPricingSchema = z.strictObject({
  basis: priceBasisSchema.optional(),
  share: z.strictObject({ key, label: text }).optional(),
  adjudicatedExtra: z.strictObject({ key, label: text }).optional(),
  extra: z.strictObject({ key, label: text, points: count }).optional(),
  modifiers: z.array(priceModifierSchema).optional(),
  requiresReview: z.literal(true).optional(),
});

export const traitChoicesSchema = z
  .array(
    z.discriminatedUnion("kind", [
      z.strictObject({
        kind: z.literal("OPTIONS"),
        key,
        label: text.optional(),
        options: z.array(z.strictObject({ key, label: text })).nonempty(),
      }),
      z.strictObject({
        kind: z.literal("RING"),
        key,
        rings: z.array(z.enum(Ring)).nonempty().optional(),
        nonDeficient: z.literal(true).optional(),
      }),
      z.strictObject({
        kind: z.literal("SKILL"),
        key,
        label: text.optional(),
        when: selectedOptionSchema.optional(),
        skillGroup: z.enum(SkillGroup).optional(),
        schoolSkill: z.literal(true).optional(),
        repeatableByValue: z.literal(true).optional(),
      }),
      z.strictObject({
        kind: z.enum(["ATTRIBUTE", "AFFILIATION", "TEXT"]),
        key,
        label: text.optional(),
        when: selectedOptionSchema.optional(),
        repeatableByValue: z.literal(true).optional(),
      }),
    ]),
  )
  .nonempty();

const effectTrigger = { when: selectedOptionSchema.optional() };

export const traitEffectsSchema = z
  .array(
    z.discriminatedUnion("kind", [
      z.strictObject({ kind: z.literal("STATUS"), delta: z.number(), ...effectTrigger }),
      z.strictObject({ kind: z.literal("WEAKNESS"), key, ...effectTrigger }),
      z.strictObject({ kind: z.literal("HEIRLOOM"), key, ...effectTrigger }),
      z.strictObject({ kind: z.literal("EQUIPMENT"), name: text, ...effectTrigger }),
      z.strictObject({ kind: z.literal("FREE_SKILL_RANK"), skillSlug: key, ...effectTrigger }),
      z.strictObject({ kind: z.literal("BETROTHAL"), key, ...effectTrigger }),
      z.strictObject({ kind: z.literal("KIHO_RATE"), ...effectTrigger }),
      z.strictObject({ kind: z.literal("SCHOOL_TRANSITION"), ...effectTrigger }),
      z.strictObject({
        kind: z.enum(["REQUIRES_TRAIT", "EXCLUDES_TRAIT"]),
        traitSlug: key,
        ...effectTrigger,
      }),
    ]),
  )
  .nonempty();

export const catalogPrerequisitesSchema = z.strictObject({
  excludesTraitSlugs: z.array(key).nonempty().optional(),
  requiresTraitSlugs: z.array(key).nonempty().optional(),
  requiresSchoolTypes: z.array(z.enum(SchoolType)).nonempty().optional(),
  minHonorRank: points.optional(),
  manual: z.literal(true).optional(),
  gmAgreement: z.literal(true).optional(),
  gmAgreementFor: selectedOptionSchema.optional(),
  campaignOnly: z.literal(true).optional(),
  excludesMonasticBrotherhood: z.literal(true).optional(),
});

export type StartingSpells = z.infer<typeof startingSpellsSchema>;
export type CatalogPrerequisites = z.infer<typeof catalogPrerequisitesSchema>;
export type TraitChoices = z.infer<typeof traitChoicesSchema>;
export type TraitPricing = z.infer<typeof traitPricingSchema>;

export type TraitEffects = z.infer<typeof traitEffectsSchema>;
export const weaknessAttributeSchema = z.enum(Attribute).exclude(["VOID"]);
