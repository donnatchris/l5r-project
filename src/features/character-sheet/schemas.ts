import { z } from "zod";

import type { Attribute } from "@/generated/prisma/enums";
import { draftSchema } from "@/rules-engine/creation/character-schema";
import { sheetDraftSchema, type SocialScore } from "@/rules-engine/progression/sheet-draft";

export const sheetNameSchema = draftSchema.shape.name.min(1);

export const saveSheetSchema = z.strictObject({
  revision: z.iso.datetime(),
  draft: sheetDraftSchema.extend({ name: sheetNameSchema.optional() }),
});

export type SaveSheetRequest = z.infer<typeof saveSheetSchema>;
export type SheetEditResult = { error?: string; notice?: string };
export type StepTarget =
  | { kind: "social"; score: SocialScore }
  | { kind: "xp" }
  | { kind: "attribute"; attribute: Attribute }
  | { kind: "skill"; skillId: string };
