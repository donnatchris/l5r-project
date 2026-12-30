CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "disadvantageCreditLimit" INTEGER NOT NULL DEFAULT 10,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Campaign_disadvantageCreditLimit_check" CHECK ("disadvantageCreditLimit" >= 0)
);

CREATE UNIQUE INDEX "Campaign_ownerId_id_key" ON "Campaign"("ownerId", "id");
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Character" ADD COLUMN "campaignId" TEXT;
CREATE INDEX "Character_ownerId_campaignId_idx" ON "Character"("ownerId", "campaignId");
ALTER TABLE "Character" ADD CONSTRAINT "Character_ownerId_campaignId_fkey"
    FOREIGN KEY ("ownerId", "campaignId") REFERENCES "Campaign"("ownerId", "id")
    ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "CharacterTraitSelection"
    ADD COLUMN "phase" "CharacterExperiencePhase" NOT NULL DEFAULT 'CREATION',
    ADD COLUMN "acquisitionNote" TEXT;
CREATE INDEX "CharacterTraitSelection_characterId_phase_idx"
    ON "CharacterTraitSelection"("characterId", "phase");
