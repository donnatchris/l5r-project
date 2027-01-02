import { z } from "zod";

export const coreSourcebookId = "l5r-4e-core";
export const allowedSourcebooksSchema = z
  .array(z.string().min(1))
  .min(1)
  .refine((ids) => new Set(ids).size === ids.length);

export type SourcebookOption = { id: string; name: string };
