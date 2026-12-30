import { z } from "zod";

import {
  Attribute,
  SkillCategory,
  SkillEmphasisMode,
  SkillGroup,
} from "../../generated/prisma/enums";

const text = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const page = z.int().positive();
export const skillRankSchema = z.int().min(1).max(10);

export const skillMasteryEffectsSchema = z
  .array(z.strictObject({ kind: z.literal("INSIGHT_BONUS"), amount: z.int().positive() }))
  .nonempty();

export const skillCatalogSchema = z
  .array(
    z
      .strictObject({
        slug,
        name: text,
        originalName: text,
        description: text,
        category: z.enum(SkillCategory).optional(),
        group: z.enum(SkillGroup).optional(),
        usualAttributes: z.array(z.enum(Attribute)),
        social: z.boolean().default(false),
        lowUse: z.boolean().default(false),
        effectGroups: z.array(z.enum(SkillGroup)).default([]),
        emphasisMode: z.enum(SkillEmphasisMode),
        reviewNote: text.optional(),
        sourcebookId: slug,
        sourcePageStart: page,
        sourcePageEnd: page.optional(),
        emphases: z
          .array(
            z.strictObject({
              slug,
              name: text,
              originalName: text,
              attribute: z.enum(Attribute).optional(),
              usage: text.optional(),
              sourcePage: page,
            }),
          )
          .default([]),
        masteries: z
          .array(
            z.strictObject({
              rank: skillRankSchema.max(9),
              description: text,
              effects: skillMasteryEffectsSchema.optional(),
              sourcePage: page,
            }),
          )
          .default([]),
      })
      .superRefine((skill, ctx) => {
        const { sourcePageStart, sourcePageEnd, emphases, masteries } = skill;
        if (sourcePageEnd !== undefined && sourcePageEnd < sourcePageStart) {
          ctx.addIssue({
            code: "custom",
            path: ["sourcePageEnd"],
            message: "Invalid source page range.",
          });
        }
        if (new Set(emphases.map(({ slug }) => slug)).size !== emphases.length) {
          ctx.addIssue({ code: "custom", path: ["emphases"], message: "Repeated emphasis slug." });
        }
        if (new Set(masteries.map(({ rank }) => rank)).size !== masteries.length) {
          ctx.addIssue({ code: "custom", path: ["masteries"], message: "Repeated mastery rank." });
        }
      }),
  )
  .nonempty()
  .refine(
    (skills) => new Set(skills.map(({ slug }) => slug)).size === skills.length,
    "Repeated skill slug.",
  );

export const skillFilterSchema = z.strictObject({
  anyOf: z
    .array(
      z.union([
        z.strictObject({ category: z.enum(SkillCategory) }),
        z.strictObject({ group: z.enum(SkillGroup) }),
      ]),
    )
    .nonempty()
    .optional(),
  excludeLow: z.literal(true).optional(),
});

const position = z.int().nonnegative();
const count = z.int().positive();

export const schoolStartingSkillChoicesSchema = z.array(
  z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("FILTER"),
      position,
      count,
      rank: skillRankSchema,
      filter: skillFilterSchema,
    }),
    z.strictObject({ kind: z.literal("EMPHASIS"), position }),
    z.strictObject({ kind: z.literal("MANUAL"), position, text }),
  ]),
);

export const schoolSkillRequirementCriteriaSchema = z.array(
  z.strictObject({
    position,
    count,
    minRank: skillRankSchema,
    filter: skillFilterSchema,
  }),
);

export type SkillFilter = z.infer<typeof skillFilterSchema>;
export type SchoolStartingSkillChoice = z.infer<typeof schoolStartingSkillChoicesSchema>[number];
export type SchoolSkillRequirementCriterion = z.infer<
  typeof schoolSkillRequirementCriteriaSchema
>[number];
