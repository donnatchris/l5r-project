BEGIN;

-- CreateEnum
CREATE TYPE "CharacterExperiencePhase" AS ENUM ('CREATION', 'CAMPAIGN');

-- CreateEnum
CREATE TYPE "CharacterExperienceKind" AS ENUM ('INITIAL_BUDGET', 'DISADVANTAGE_CREDIT', 'AWARD', 'PURCHASE', 'REFUND', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "CharacterCreationChoiceOrigin" AS ENUM ('FAMILY', 'SCHOOL');

-- CreateTable
CREATE TABLE "Character" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT,
    "portraitUrl" TEXT,
    "age" INTEGER,
    "physicalDescription" TEXT,
    "personality" TEXT,
    "backstory" TEXT,
    "motivations" TEXT,
    "notes" TEXT,
    "settingYear" INTEGER,
    "affiliationId" TEXT,
    "familyProfileId" TEXT,
    "initialSchoolId" TEXT,
    "honor" DECIMAL(3,1),
    "glory" DECIMAL(3,1),
    "status" DECIMAL(3,1),
    "wounds" INTEGER,
    "voidPoints" INTEGER,
    "finalizedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Character_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterExperienceEntry" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "phase" "CharacterExperiencePhase" NOT NULL,
    "kind" "CharacterExperienceKind" NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversesId" TEXT,

    CONSTRAINT "CharacterExperienceEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterAttributePurchase" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "attribute" "Attribute" NOT NULL,
    "fromRank" INTEGER NOT NULL,
    "toRank" INTEGER NOT NULL,
    "experienceEntryId" TEXT,

    CONSTRAINT "CharacterAttributePurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterSkill" (
    "characterId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,

    CONSTRAINT "CharacterSkill_pkey" PRIMARY KEY ("characterId","skillId")
);

-- CreateTable
CREATE TABLE "CharacterSkillPurchase" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "fromRank" INTEGER NOT NULL,
    "toRank" INTEGER NOT NULL,
    "experienceEntryId" TEXT,

    CONSTRAINT "CharacterSkillPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterSkillEmphasis" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "emphasisId" TEXT,
    "customName" TEXT,
    "experienceEntryId" TEXT,

    CONSTRAINT "CharacterSkillEmphasis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterTraitSelection" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "traitId" TEXT NOT NULL,
    "choices" JSONB,
    "experienceEntryId" TEXT,

    CONSTRAINT "CharacterTraitSelection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterCreationChoice" (
    "characterId" TEXT NOT NULL,
    "origin" "CharacterCreationChoiceOrigin" NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "groupKey" TEXT NOT NULL,
    "selection" JSONB NOT NULL,

    CONSTRAINT "CharacterCreationChoice_pkey" PRIMARY KEY ("characterId","origin","sourceKey","groupKey")
);

-- CreateTable
CREATE TABLE "CharacterSchoolStep" (
    "characterId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "schoolId" TEXT NOT NULL,
    "schoolRank" INTEGER,
    "insightRank" INTEGER,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CharacterSchoolStep_pkey" PRIMARY KEY ("characterId","position")
);

-- CreateTable
CREATE TABLE "CharacterSpell" (
    "characterId" TEXT NOT NULL,
    "spellId" TEXT NOT NULL,
    "experienceEntryId" TEXT,

    CONSTRAINT "CharacterSpell_pkey" PRIMARY KEY ("characterId","spellId")
);

-- CreateTable
CREATE TABLE "CharacterKata" (
    "characterId" TEXT NOT NULL,
    "kataId" TEXT NOT NULL,
    "experienceEntryId" TEXT,

    CONSTRAINT "CharacterKata_pkey" PRIMARY KEY ("characterId","kataId")
);

-- CreateTable
CREATE TABLE "CharacterEquipment" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "equipped" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,

    CONSTRAINT "CharacterEquipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterResource" (
    "characterId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "CharacterResource_pkey" PRIMARY KEY ("characterId","name")
);

-- CreateTable
CREATE TABLE "CharacterRulesSnapshot" (
    "characterId" TEXT NOT NULL,
    "schemaVersion" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CharacterRulesSnapshot_pkey" PRIMARY KEY ("characterId")
);

-- CreateIndex
CREATE INDEX "Character_ownerId_updatedAt_idx" ON "Character"("ownerId", "updatedAt");

-- CreateIndex
CREATE INDEX "Character_affiliationId_idx" ON "Character"("affiliationId");

-- CreateIndex
CREATE INDEX "Character_familyProfileId_affiliationId_idx" ON "Character"("familyProfileId", "affiliationId");

-- CreateIndex
CREATE INDEX "Character_initialSchoolId_idx" ON "Character"("initialSchoolId");

-- CreateIndex
CREATE INDEX "CharacterExperienceEntry_characterId_recordedAt_idx" ON "CharacterExperienceEntry"("characterId", "recordedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterExperienceEntry_characterId_id_key" ON "CharacterExperienceEntry"("characterId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterExperienceEntry_characterId_reversesId_key" ON "CharacterExperienceEntry"("characterId", "reversesId");

-- CreateIndex
CREATE INDEX "CharacterAttributePurchase_characterId_attribute_idx" ON "CharacterAttributePurchase"("characterId", "attribute");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterAttributePurchase_characterId_experienceEntryId_key" ON "CharacterAttributePurchase"("characterId", "experienceEntryId");

-- CreateIndex
CREATE INDEX "CharacterSkill_skillId_idx" ON "CharacterSkill"("skillId");

-- CreateIndex
CREATE INDEX "CharacterSkillPurchase_characterId_skillId_idx" ON "CharacterSkillPurchase"("characterId", "skillId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterSkillPurchase_characterId_experienceEntryId_key" ON "CharacterSkillPurchase"("characterId", "experienceEntryId");

-- CreateIndex
CREATE INDEX "CharacterSkillEmphasis_skillId_emphasisId_idx" ON "CharacterSkillEmphasis"("skillId", "emphasisId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterSkillEmphasis_characterId_experienceEntryId_key" ON "CharacterSkillEmphasis"("characterId", "experienceEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterSkillEmphasis_characterId_skillId_emphasisId_key" ON "CharacterSkillEmphasis"("characterId", "skillId", "emphasisId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterSkillEmphasis_characterId_skillId_customName_key" ON "CharacterSkillEmphasis"("characterId", "skillId", "customName");

-- CreateIndex
CREATE INDEX "CharacterTraitSelection_traitId_idx" ON "CharacterTraitSelection"("traitId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterTraitSelection_characterId_experienceEntryId_key" ON "CharacterTraitSelection"("characterId", "experienceEntryId");

-- CreateIndex
CREATE INDEX "CharacterSchoolStep_schoolId_idx" ON "CharacterSchoolStep"("schoolId");

-- CreateIndex
CREATE INDEX "CharacterSpell_spellId_idx" ON "CharacterSpell"("spellId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterSpell_characterId_experienceEntryId_key" ON "CharacterSpell"("characterId", "experienceEntryId");

-- CreateIndex
CREATE INDEX "CharacterKata_kataId_idx" ON "CharacterKata"("kataId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterKata_characterId_experienceEntryId_key" ON "CharacterKata"("characterId", "experienceEntryId");

-- CreateIndex
CREATE INDEX "CharacterEquipment_characterId_idx" ON "CharacterEquipment"("characterId");

-- AddForeignKey
ALTER TABLE "Character" ADD CONSTRAINT "Character_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Character" ADD CONSTRAINT "Character_affiliationId_fkey" FOREIGN KEY ("affiliationId") REFERENCES "Affiliation"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Character" ADD CONSTRAINT "Character_familyProfileId_affiliationId_fkey" FOREIGN KEY ("familyProfileId", "affiliationId") REFERENCES "FamilyProfile"("id", "affiliationId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Character" ADD CONSTRAINT "Character_initialSchoolId_fkey" FOREIGN KEY ("initialSchoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterExperienceEntry" ADD CONSTRAINT "CharacterExperienceEntry_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterExperienceEntry" ADD CONSTRAINT "CharacterExperienceEntry_characterId_reversesId_fkey" FOREIGN KEY ("characterId", "reversesId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CharacterAttributePurchase" ADD CONSTRAINT "CharacterAttributePurchase_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterAttributePurchase" ADD CONSTRAINT "CharacterAttributePurchase_characterId_experienceEntryId_fkey" FOREIGN KEY ("characterId", "experienceEntryId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CharacterSkill" ADD CONSTRAINT "CharacterSkill_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSkill" ADD CONSTRAINT "CharacterSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSkillPurchase" ADD CONSTRAINT "CharacterSkillPurchase_characterId_skillId_fkey" FOREIGN KEY ("characterId", "skillId") REFERENCES "CharacterSkill"("characterId", "skillId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSkillPurchase" ADD CONSTRAINT "CharacterSkillPurchase_characterId_experienceEntryId_fkey" FOREIGN KEY ("characterId", "experienceEntryId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CharacterSkillEmphasis" ADD CONSTRAINT "CharacterSkillEmphasis_characterId_skillId_fkey" FOREIGN KEY ("characterId", "skillId") REFERENCES "CharacterSkill"("characterId", "skillId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSkillEmphasis" ADD CONSTRAINT "CharacterSkillEmphasis_skillId_emphasisId_fkey" FOREIGN KEY ("skillId", "emphasisId") REFERENCES "SkillEmphasis"("skillId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSkillEmphasis" ADD CONSTRAINT "CharacterSkillEmphasis_characterId_experienceEntryId_fkey" FOREIGN KEY ("characterId", "experienceEntryId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CharacterTraitSelection" ADD CONSTRAINT "CharacterTraitSelection_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterTraitSelection" ADD CONSTRAINT "CharacterTraitSelection_traitId_fkey" FOREIGN KEY ("traitId") REFERENCES "CharacterTrait"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterTraitSelection" ADD CONSTRAINT "CharacterTraitSelection_characterId_experienceEntryId_fkey" FOREIGN KEY ("characterId", "experienceEntryId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CharacterCreationChoice" ADD CONSTRAINT "CharacterCreationChoice_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSchoolStep" ADD CONSTRAINT "CharacterSchoolStep_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSchoolStep" ADD CONSTRAINT "CharacterSchoolStep_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSpell" ADD CONSTRAINT "CharacterSpell_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSpell" ADD CONSTRAINT "CharacterSpell_spellId_fkey" FOREIGN KEY ("spellId") REFERENCES "Spell"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSpell" ADD CONSTRAINT "CharacterSpell_characterId_experienceEntryId_fkey" FOREIGN KEY ("characterId", "experienceEntryId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CharacterKata" ADD CONSTRAINT "CharacterKata_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterKata" ADD CONSTRAINT "CharacterKata_kataId_fkey" FOREIGN KEY ("kataId") REFERENCES "Kata"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterKata" ADD CONSTRAINT "CharacterKata_characterId_experienceEntryId_fkey" FOREIGN KEY ("characterId", "experienceEntryId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CharacterEquipment" ADD CONSTRAINT "CharacterEquipment_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterResource" ADD CONSTRAINT "CharacterResource_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterRulesSnapshot" ADD CONSTRAINT "CharacterRulesSnapshot_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Composite foreign keys skip a row when one of the source columns is null.
ALTER TABLE "Character"
    ADD CONSTRAINT "Character_familyProfile_requires_affiliation"
    CHECK ("familyProfileId" IS NULL OR "affiliationId" IS NOT NULL);

ALTER TABLE "CharacterAttributePurchase"
    ADD CONSTRAINT "CharacterAttributePurchase_one_rank"
    CHECK ("fromRank" >= 0 AND "toRank" - 1 = "fromRank");

ALTER TABLE "CharacterSkillPurchase"
    ADD CONSTRAINT "CharacterSkillPurchase_one_rank"
    CHECK ("fromRank" >= 0 AND "toRank" - 1 = "fromRank");

ALTER TABLE "CharacterSkillEmphasis"
    ADD CONSTRAINT "CharacterSkillEmphasis_catalog_or_custom"
    CHECK (("emphasisId" IS NOT NULL) <> ("customName" IS NOT NULL));

ALTER TABLE "CharacterExperienceEntry"
    ADD CONSTRAINT "CharacterExperienceEntry_amount_matches_kind"
    CHECK (
        CASE "kind"
            WHEN 'PURCHASE' THEN "amount" <= 0
            WHEN 'ADJUSTMENT' THEN "amount" <> 0
            ELSE "amount" >= 0
        END
    ),
    ADD CONSTRAINT "CharacterExperienceEntry_refund_reference"
    CHECK (
        ("kind" = 'REFUND') = ("reversesId" IS NOT NULL)
        AND "reversesId" IS DISTINCT FROM "id"
    );

-- A refund must offset a purchase exactly. Corrections are separate entries.
CREATE FUNCTION check_character_experience_entry() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF (NEW."id", NEW."characterId", NEW."phase", NEW."kind", NEW."amount", NEW."reversesId")
            IS DISTINCT FROM
            (OLD."id", OLD."characterId", OLD."phase", OLD."kind", OLD."amount", OLD."reversesId") THEN
            RAISE EXCEPTION 'Recorded character XP entries cannot be rewritten'
                USING ERRCODE = 'check_violation';
        END IF;
    ELSIF NEW."kind" = 'REFUND' AND NOT EXISTS (
        SELECT 1
        FROM "CharacterExperienceEntry" AS purchase
        WHERE purchase."characterId" = NEW."characterId"
            AND purchase."id" = NEW."reversesId"
            AND purchase."kind" = 'PURCHASE'
            AND purchase."amount"::bigint + NEW."amount" = 0
    ) THEN
        RAISE EXCEPTION 'A character XP refund must offset a purchase on the same character'
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "CharacterExperienceEntry_check_record"
BEFORE INSERT OR UPDATE OF "id", "characterId", "phase", "kind", "amount", "reversesId"
ON "CharacterExperienceEntry"
FOR EACH ROW EXECUTE FUNCTION check_character_experience_entry();

COMMIT;
