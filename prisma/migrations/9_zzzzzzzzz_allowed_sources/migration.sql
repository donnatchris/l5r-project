ALTER TABLE "Character" ADD COLUMN "allowedSourcebookIds" TEXT[] NOT NULL DEFAULT ARRAY['l5r-4e-core']::TEXT[];
