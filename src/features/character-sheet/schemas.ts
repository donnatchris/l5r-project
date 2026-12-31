import { z } from "zod";

import { Ring, type Attribute } from "@/generated/prisma/enums";
import { draftSchema } from "@/rules-engine/creation/character-schema";
import { sheetDraftSchema, type SocialScore } from "@/rules-engine/progression/sheet-draft";

export const currentInitiativeSchema = z.int32().nullable();

export const sheetNameSchema = draftSchema.shape.name.min(1);

export const saveSheetSchema = z.strictObject({
  revision: z.iso.datetime(),
  draft: sheetDraftSchema.extend({ name: sheetNameSchema.optional() }),
});

export const changeSpellSlotSchema = z
  .strictObject({
    ring: z.enum(Ring),
    position: z.int32().positive(),
    used: z.boolean(),
  })
  .or(z.literal("reset"));

export const spendSpellCastSchema = z.strictObject({
  spellId: z.string().min(1),
  element: z.enum(Ring),
  slotRing: z.enum(Ring),
  useVoid: z.boolean(),
});

export type SaveSheetRequest = z.infer<typeof saveSheetSchema>;
export type ChangeSpellSlotRequest = z.infer<typeof changeSpellSlotSchema>;
export type SpendSpellCastRequest = z.infer<typeof spendSpellCastSchema>;
export type SheetEditResult = { error?: string; notice?: string };
export type StepTarget =
  | { kind: "social"; score: SocialScore }
  | { kind: "xp" }
  | { kind: "attribute"; attribute: Attribute }
  | { kind: "skill"; skillId: string };
