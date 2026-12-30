BEGIN;

-- CreateEnum
CREATE TYPE "SkillCategory" AS ENUM ('HIGH', 'BUGEI', 'MERCHANT', 'LOW');

-- CreateEnum
CREATE TYPE "SkillGroup" AS ENUM ('ARTISAN', 'CRAFT', 'GAMES', 'LORE', 'PERFORM', 'WEAPONS');

-- CreateEnum
CREATE TYPE "SkillEmphasisMode" AS ENUM ('LISTED', 'OPEN', 'UNSPECIFIED');

-- AlterTable
ALTER TABLE "School" ADD COLUMN     "skillRequirementCriteria" JSONB,
ADD COLUMN     "startingSkillChoices" JSONB;

-- CreateTable
CREATE TABLE "Skill" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "SkillCategory",
    "group" "SkillGroup",
    "usualAttributes" "Attribute"[],
    "social" BOOLEAN NOT NULL DEFAULT false,
    "lowUse" BOOLEAN NOT NULL DEFAULT false,
    "effectGroups" "SkillGroup"[],
    "emphasisMode" "SkillEmphasisMode" NOT NULL,
    "reviewNote" TEXT,
    "sourcebookId" TEXT NOT NULL,
    "sourcePageStart" INTEGER NOT NULL,
    "sourcePageEnd" INTEGER,

    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillEmphasis" (
    "id" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "attribute" "Attribute",
    "usage" TEXT,
    "sourcebookId" TEXT NOT NULL,
    "sourcePage" INTEGER NOT NULL,

    CONSTRAINT "SkillEmphasis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillMasteryAbility" (
    "skillId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "effects" JSONB,
    "sourcebookId" TEXT NOT NULL,
    "sourcePage" INTEGER NOT NULL,

    CONSTRAINT "SkillMasteryAbility_pkey" PRIMARY KEY ("skillId","rank")
);

-- CreateTable
CREATE TABLE "SchoolStartingSkill" (
    "schoolId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "option" INTEGER NOT NULL DEFAULT 0,
    "skillId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "emphasisId" TEXT,

    CONSTRAINT "SchoolStartingSkill_pkey" PRIMARY KEY ("schoolId","position","option")
);

-- CreateTable
CREATE TABLE "SchoolSkillRequirement" (
    "schoolId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "skillId" TEXT NOT NULL,
    "minRank" INTEGER NOT NULL,
    "emphasisId" TEXT,

    CONSTRAINT "SchoolSkillRequirement_pkey" PRIMARY KEY ("schoolId","position")
);

-- CreateIndex
CREATE UNIQUE INDEX "Skill_slug_key" ON "Skill"("slug");

-- CreateIndex
CREATE INDEX "Skill_category_idx" ON "Skill"("category");

-- CreateIndex
CREATE INDEX "Skill_group_idx" ON "Skill"("group");

-- CreateIndex
CREATE INDEX "Skill_sourcebookId_idx" ON "Skill"("sourcebookId");

-- CreateIndex
CREATE INDEX "SkillEmphasis_sourcebookId_idx" ON "SkillEmphasis"("sourcebookId");

-- CreateIndex
CREATE UNIQUE INDEX "SkillEmphasis_skillId_slug_key" ON "SkillEmphasis"("skillId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "SkillEmphasis_skillId_id_key" ON "SkillEmphasis"("skillId", "id");

-- CreateIndex
CREATE INDEX "SkillMasteryAbility_sourcebookId_idx" ON "SkillMasteryAbility"("sourcebookId");

-- CreateIndex
CREATE INDEX "SchoolStartingSkill_skillId_emphasisId_idx" ON "SchoolStartingSkill"("skillId", "emphasisId");

-- CreateIndex
CREATE INDEX "SchoolSkillRequirement_skillId_emphasisId_idx" ON "SchoolSkillRequirement"("skillId", "emphasisId");

-- AddForeignKey
ALTER TABLE "Skill" ADD CONSTRAINT "Skill_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillEmphasis" ADD CONSTRAINT "SkillEmphasis_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillEmphasis" ADD CONSTRAINT "SkillEmphasis_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillMasteryAbility" ADD CONSTRAINT "SkillMasteryAbility_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillMasteryAbility" ADD CONSTRAINT "SkillMasteryAbility_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolStartingSkill" ADD CONSTRAINT "SchoolStartingSkill_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolStartingSkill" ADD CONSTRAINT "SchoolStartingSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolStartingSkill" ADD CONSTRAINT "SchoolStartingSkill_skillId_emphasisId_fkey" FOREIGN KEY ("skillId", "emphasisId") REFERENCES "SkillEmphasis"("skillId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolSkillRequirement" ADD CONSTRAINT "SchoolSkillRequirement_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolSkillRequirement" ADD CONSTRAINT "SchoolSkillRequirement_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolSkillRequirement" ADD CONSTRAINT "SchoolSkillRequirement_skillId_emphasisId_fkey" FOREIGN KEY ("skillId", "emphasisId") REFERENCES "SkillEmphasis"("skillId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Vérifier les rangs et la position des références, y compris lors d'un import SQL.
ALTER TABLE "SkillMasteryAbility" ADD CONSTRAINT "SkillMasteryAbility_rank_check"
    CHECK ("rank" BETWEEN 1 AND 9);
ALTER TABLE "SchoolStartingSkill" ADD CONSTRAINT "SchoolStartingSkill_values_check"
    CHECK ("position" >= 0 AND "option" >= 0 AND "rank" BETWEEN 1 AND 10);
ALTER TABLE "SchoolSkillRequirement" ADD CONSTRAINT "SchoolSkillRequirement_values_check"
    CHECK ("position" >= 0 AND "minRank" BETWEEN 1 AND 10);

COMMIT;
