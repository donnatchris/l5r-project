BEGIN;

-- CreateEnum
CREATE TYPE "AffiliationKind" AS ENUM ('MAJOR_CLAN', 'MINOR_CLAN', 'UNCLASSIFIED_CLAN', 'IMPERIAL_FAMILIES', 'MONASTIC_BROTHERHOOD', 'INDEPENDENT', 'OTHER');

-- CreateEnum
CREATE TYPE "FamilyKind" AS ENUM ('LINEAGE', 'MONASTIC_ORDER');

-- CreateEnum
CREATE TYPE "Attribute" AS ENUM ('AGILITY', 'AWARENESS', 'INTELLIGENCE', 'PERCEPTION', 'REFLEXES', 'STAMINA', 'STRENGTH', 'WILLPOWER', 'VOID');

-- CreateEnum
CREATE TYPE "Ring" AS ENUM ('AIR', 'EARTH', 'FIRE', 'WATER', 'VOID');

-- CreateEnum
CREATE TYPE "SchoolCategory" AS ENUM ('BASIC', 'ADVANCED', 'ALTERNATE_PATH');

-- CreateEnum
CREATE TYPE "SchoolType" AS ENUM ('ARTISAN', 'BUSHI', 'COURTIER', 'MONK', 'NINJA', 'SHUGENJA');

-- CreateEnum
CREATE TYPE "SchoolAffiliationKind" AS ENUM ('LISTED', 'HISTORICAL_REUSE');

-- CreateEnum
CREATE TYPE "SpellTradition" AS ENUM ('SHUGENJA', 'MAHO');

-- CreateEnum
CREATE TYPE "KataSchoolAccess" AS ENUM ('ANY_BUSHI', 'LISTED_SCHOOLS');

-- CreateEnum
CREATE TYPE "CharacterTraitKind" AS ENUM ('ADVANTAGE', 'DISADVANTAGE');

-- CreateEnum
CREATE TYPE "CharacterTraitSubtype" AS ENUM ('PHYSICAL', 'MENTAL', 'SOCIAL', 'MATERIAL', 'SPIRITUAL', 'VARIES');

-- CreateTable
CREATE TABLE "Sourcebook" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "originalName" TEXT,
    "description" TEXT,
    "publicationYear" INTEGER,
    "coverUrl" TEXT,
    "language" TEXT NOT NULL DEFAULT 'fr',
    "isCore" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sourcebook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Affiliation" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "AffiliationKind" NOT NULL,
    "summary" TEXT,
    "description" TEXT,
    "motto" TEXT,
    "primaryColor" TEXT,
    "secondaryColor" TEXT,
    "emblemUrl" TEXT,
    "illustrationUrl" TEXT,
    "playable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Affiliation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Family" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "FamilyKind" NOT NULL,
    "emblemUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Family_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FamilyProfile" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "affiliationId" TEXT NOT NULL,
    "bonus" "Attribute",
    "description" TEXT,
    "context" TEXT,
    "validFromYear" INTEGER,
    "validUntilYear" INTEGER,
    "playable" BOOLEAN NOT NULL DEFAULT true,
    "requirements" JSONB,
    "effects" JSONB,
    "sourcebookId" TEXT NOT NULL,
    "sourcePage" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FamilyProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "School" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "SchoolCategory" NOT NULL,
    "types" "SchoolType"[],
    "summary" TEXT,
    "description" TEXT NOT NULL,
    "playable" BOOLEAN NOT NULL DEFAULT true,
    "prerequisites" JSONB,
    "bonus" "Attribute",
    "startingHonor" DECIMAL(3,1),
    "startingSkills" JSONB,
    "startingEquipment" JSONB,
    "startingSpells" JSONB,
    "affinityDeficiency" JSONB,
    "devotion" JSONB,
    "replacementRank" INTEGER,
    "special" TEXT,
    "effects" JSONB,
    "additionalOptions" JSONB,
    "sourcebookId" TEXT NOT NULL,
    "sourcePageStart" INTEGER NOT NULL,
    "sourcePageEnd" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "School_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolAffiliation" (
    "schoolId" TEXT NOT NULL,
    "affiliationId" TEXT NOT NULL,
    "kind" "SchoolAffiliationKind" NOT NULL DEFAULT 'LISTED',
    "context" TEXT,
    "validFromYear" INTEGER,
    "validUntilYear" INTEGER,
    "sourcebookId" TEXT,
    "sourcePage" INTEGER,

    CONSTRAINT "SchoolAffiliation_pkey" PRIMARY KEY ("schoolId","affiliationId")
);

-- CreateTable
CREATE TABLE "SchoolFamilyProfile" (
    "schoolId" TEXT NOT NULL,
    "affiliationId" TEXT NOT NULL,
    "familyProfileId" TEXT NOT NULL,

    CONSTRAINT "SchoolFamilyProfile_pkey" PRIMARY KEY ("schoolId","affiliationId","familyProfileId")
);

-- CreateTable
CREATE TABLE "Technique" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "rank" INTEGER,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "prerequisites" JSONB,
    "effects" JSONB,
    "sourcebookId" TEXT,
    "sourcePage" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Technique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Spell" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "tradition" "SpellTradition" NOT NULL DEFAULT 'SHUGENJA',
    "rings" "Ring"[],
    "masteryLevel" INTEGER NOT NULL,
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "range" TEXT NOT NULL,
    "areaOfEffect" TEXT NOT NULL,
    "duration" TEXT NOT NULL,
    "raises" TEXT NOT NULL,
    "castingTime" TEXT,
    "prerequisites" JSONB,
    "effects" JSONB,
    "sourcebookId" TEXT NOT NULL,
    "sourcePageStart" INTEGER NOT NULL,
    "sourcePageEnd" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Spell_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Kata" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "ring" "Ring" NOT NULL,
    "masteryLevel" INTEGER NOT NULL,
    "schoolAccess" "KataSchoolAccess" NOT NULL,
    "prerequisites" JSONB,
    "effects" JSONB,
    "sourcebookId" TEXT NOT NULL,
    "sourcePageStart" INTEGER NOT NULL,
    "sourcePageEnd" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Kata_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KataSchool" (
    "kataId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,

    CONSTRAINT "KataSchool_pkey" PRIMARY KEY ("kataId","schoolId")
);

-- CreateTable
CREATE TABLE "CharacterTrait" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "kind" "CharacterTraitKind" NOT NULL,
    "subtype" "CharacterTraitSubtype" NOT NULL,
    "basePoints" INTEGER,
    "pricing" JSONB,
    "choices" JSONB,
    "prerequisites" JSONB,
    "effects" JSONB,
    "sourcebookId" TEXT NOT NULL,
    "sourcePageStart" INTEGER NOT NULL,
    "sourcePageEnd" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CharacterTrait_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Sourcebook_slug_key" ON "Sourcebook"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Affiliation_slug_key" ON "Affiliation"("slug");

-- CreateIndex
CREATE INDEX "Affiliation_kind_idx" ON "Affiliation"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "Family_slug_key" ON "Family"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "FamilyProfile_slug_key" ON "FamilyProfile"("slug");

-- CreateIndex
CREATE INDEX "FamilyProfile_familyId_affiliationId_idx" ON "FamilyProfile"("familyId", "affiliationId");

-- CreateIndex
CREATE INDEX "FamilyProfile_affiliationId_idx" ON "FamilyProfile"("affiliationId");

-- CreateIndex
CREATE INDEX "FamilyProfile_sourcebookId_idx" ON "FamilyProfile"("sourcebookId");

-- CreateIndex
CREATE UNIQUE INDEX "FamilyProfile_id_affiliationId_key" ON "FamilyProfile"("id", "affiliationId");

-- CreateIndex
CREATE UNIQUE INDEX "School_slug_key" ON "School"("slug");

-- CreateIndex
CREATE INDEX "School_category_idx" ON "School"("category");

-- CreateIndex
CREATE INDEX "School_sourcebookId_idx" ON "School"("sourcebookId");

-- CreateIndex
CREATE INDEX "SchoolAffiliation_affiliationId_idx" ON "SchoolAffiliation"("affiliationId");

-- CreateIndex
CREATE INDEX "SchoolAffiliation_sourcebookId_idx" ON "SchoolAffiliation"("sourcebookId");

-- CreateIndex
CREATE INDEX "SchoolFamilyProfile_familyProfileId_affiliationId_idx" ON "SchoolFamilyProfile"("familyProfileId", "affiliationId");

-- CreateIndex
CREATE UNIQUE INDEX "Technique_slug_key" ON "Technique"("slug");

-- CreateIndex
CREATE INDEX "Technique_sourcebookId_idx" ON "Technique"("sourcebookId");

-- CreateIndex
CREATE UNIQUE INDEX "Technique_schoolId_rank_key" ON "Technique"("schoolId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "Spell_slug_key" ON "Spell"("slug");

-- CreateIndex
CREATE INDEX "Spell_sourcebookId_idx" ON "Spell"("sourcebookId");

-- CreateIndex
CREATE INDEX "Spell_tradition_masteryLevel_idx" ON "Spell"("tradition", "masteryLevel");

-- CreateIndex
CREATE UNIQUE INDEX "Kata_slug_key" ON "Kata"("slug");

-- CreateIndex
CREATE INDEX "Kata_sourcebookId_idx" ON "Kata"("sourcebookId");

-- CreateIndex
CREATE INDEX "Kata_ring_masteryLevel_idx" ON "Kata"("ring", "masteryLevel");

-- CreateIndex
CREATE INDEX "KataSchool_schoolId_idx" ON "KataSchool"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterTrait_slug_key" ON "CharacterTrait"("slug");

-- CreateIndex
CREATE INDEX "CharacterTrait_sourcebookId_idx" ON "CharacterTrait"("sourcebookId");

-- CreateIndex
CREATE INDEX "CharacterTrait_kind_subtype_idx" ON "CharacterTrait"("kind", "subtype");

-- AddForeignKey
ALTER TABLE "FamilyProfile" ADD CONSTRAINT "FamilyProfile_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyProfile" ADD CONSTRAINT "FamilyProfile_affiliationId_fkey" FOREIGN KEY ("affiliationId") REFERENCES "Affiliation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyProfile" ADD CONSTRAINT "FamilyProfile_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "School" ADD CONSTRAINT "School_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolAffiliation" ADD CONSTRAINT "SchoolAffiliation_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolAffiliation" ADD CONSTRAINT "SchoolAffiliation_affiliationId_fkey" FOREIGN KEY ("affiliationId") REFERENCES "Affiliation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolAffiliation" ADD CONSTRAINT "SchoolAffiliation_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolFamilyProfile" ADD CONSTRAINT "SchoolFamilyProfile_schoolId_affiliationId_fkey" FOREIGN KEY ("schoolId", "affiliationId") REFERENCES "SchoolAffiliation"("schoolId", "affiliationId") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "SchoolFamilyProfile" ADD CONSTRAINT "SchoolFamilyProfile_familyProfileId_affiliationId_fkey" FOREIGN KEY ("familyProfileId", "affiliationId") REFERENCES "FamilyProfile"("id", "affiliationId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Technique" ADD CONSTRAINT "Technique_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Technique" ADD CONSTRAINT "Technique_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Spell" ADD CONSTRAINT "Spell_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kata" ADD CONSTRAINT "Kata_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KataSchool" ADD CONSTRAINT "KataSchool_kataId_fkey" FOREIGN KEY ("kataId") REFERENCES "Kata"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KataSchool" ADD CONSTRAINT "KataSchool_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterTrait" ADD CONSTRAINT "CharacterTrait_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
