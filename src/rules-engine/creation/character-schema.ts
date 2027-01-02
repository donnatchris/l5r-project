import { allowedSourcebooksSchema } from "@/rules-engine/sourcebooks";
import { tattooChoiceSchema } from "@/rules-engine/tattoos";
import { kihoChoiceSchema } from "../kihos";
import { z } from "zod";

import { woundMultiplierSchema } from "../wounds";
import { Attribute, Ring } from "@/generated/prisma/enums";

const key = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/);
export const defaultDisadvantageCreditLimit = 10;
export const disadvantageCreditLimitSchema = z.int().min(0).max(2_147_483_647);
export const campaignSettingsSchema = z.strictObject({
  id: key.or(z.literal("")),
  name: z.string().trim().min(1).max(100),
  woundMultiplier: woundMultiplierSchema,
  disadvantageCreditLimit: disadvantageCreditLimitSchema,
});

const baseOriginSchema = z.strictObject({
  affiliationId: key.or(z.literal("")),
  familyProfileId: key.or(z.literal("")),
  schoolId: key.or(z.literal("")),
  path: z.enum(["STANDARD", "CLAN_RONIN", "RONIN_WITHOUT_SCHOOL", "RONIN_PATH"]),
  settingYear: z.string().regex(/^\d{0,4}$/),
  schoolException: z.enum(["", "DIFFERENT_SCHOOL", "HISTORICAL"]),
});

export const originSchema = baseOriginSchema;

export const traitValuesSchema = z.record(
  key,
  z.union([z.string().max(250), z.int().min(0).max(1000)]),
);

export const traitAgreementSchema = z.strictObject({
  note: z.string().trim().min(1).max(1000),
  choices: traitValuesSchema,
});

export const startingXpSchema = z.int().min(0).max(2_147_483_622);
export const defaultStartingXp = 40;
export const characterNotesMaxLength = 16_000;

export const draftSchema = baseOriginSchema.extend({
  name: z.string().trim().max(100),
  notes: z.string().trim().max(characterNotesMaxLength),
  agreement: z.string().max(500),
  trainingKey: key.or(z.literal("")),
  attributes: z.partialRecord(z.enum(Attribute), z.int().min(2).max(10)),
  schoolSkills: z.record(z.string().regex(/^\d{1,3}$/), z.array(key).max(10)),
  skills: z.array(z.strictObject({ skillId: key, rank: z.int().min(1).max(10) })).max(150),
  emphases: z.array(z.strictObject({ skillId: key, emphasisId: key })).max(150),
  traits: z.array(
    z.strictObject({
      traitId: key,
      choices: traitValuesSchema,
      agreement: traitAgreementSchema.nullable().optional(),
    }),
  ),
  woundMultiplier: woundMultiplierSchema.nullable().optional(),
  allowOptionalKihos: z.boolean().optional(),
  tattoos: z.array(tattooChoiceSchema).max(2).optional(),
  kihos: z.array(kihoChoiceSchema).max(44).optional(),
  allowFreeAdditions: z.boolean().optional(),
  allowedSourcebookIds: allowedSourcebooksSchema.optional(),
  campaignId: key.or(z.literal("")).optional(),
  spells: z.record(
    z.string().regex(/^\d{1,3}$/),
    z.strictObject({
      ring: z.enum(Ring).or(z.literal("")),
      slugs: z.array(key).max(10),
    }),
  ),
  katas: z.array(key).max(50),
  affinity: z.enum(Ring).or(z.literal("")),
  equipment: z.record(z.string().regex(/^\d{1,3}$/), z.string().trim().max(150)),
});

export const storedDraftSchema = z.strictObject({
  version: z.literal(1),
  choices: draftSchema,
  agreement: z.strictObject({ key: z.string(), recordedAt: z.iso.datetime() }).nullable(),
});

export const saveRequestSchema = z.strictObject({
  id: key,
  revision: z.iso.datetime().nullable(),
  startingXp: startingXpSchema,
  draft: draftSchema.omit({
    attributes: true,
    skills: true,
    emphases: true,
    traits: true,
    spells: true,
    katas: true,
  }),
});

export type OriginChoices = z.infer<typeof originSchema>;
export type CharacterDraft = z.infer<typeof draftSchema>;
export type StoredDraft = z.infer<typeof storedDraftSchema>;

export const emptyDraft: CharacterDraft = {
  affiliationId: "",
  familyProfileId: "",
  schoolId: "",
  path: "STANDARD",
  settingYear: "",
  schoolException: "",
  name: "",
  notes: "",
  agreement: "",
  trainingKey: "",
  attributes: {},
  schoolSkills: {},
  skills: [],
  emphases: [],
  traits: [],
  campaignId: "",
  allowFreeAdditions: false,
  spells: {},
  katas: [],
  affinity: "",
  equipment: {},
};

export function getOriginChoices(draft: OriginChoices): OriginChoices {
  const { affiliationId, familyProfileId, schoolId, path, settingYear, schoolException } = draft;
  return { affiliationId, familyProfileId, schoolId, path, settingYear, schoolException };
}
