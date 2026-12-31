ALTER TABLE "Campaign" ADD COLUMN "woundMultiplier" INTEGER NOT NULL DEFAULT 2
    CHECK ("woundMultiplier" IN (2, 3, 4, 5));

UPDATE "Character" SET "wounds" = 0 WHERE "wounds" IS NULL;
ALTER TABLE "Character"
    ALTER COLUMN "wounds" SET DEFAULT 0,
    ALTER COLUMN "wounds" SET NOT NULL,
    ADD CONSTRAINT "Character_wounds_check" CHECK ("wounds" >= 0),
    ADD COLUMN "woundMultiplier" INTEGER CHECK ("woundMultiplier" IN (2, 3, 4, 5));
