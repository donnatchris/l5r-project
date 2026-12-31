-- CreateEnum
CREATE TYPE "KihoType" AS ENUM ('INTERNAL', 'MARTIAL', 'MYSTICAL', 'KHARMIC');

-- CreateEnum
CREATE TYPE "KihoOrigin" AS ENUM ('CREATION', 'RANK', 'PURCHASE', 'FREE');

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "allowOptionalKihos" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Kiho" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "ring" "Ring" NOT NULL,
    "masteryLevel" INTEGER NOT NULL,
    "type" "KihoType" NOT NULL,
    "atemi" BOOLEAN NOT NULL,
    "sourcebookId" TEXT NOT NULL,
    "sourcePageStart" INTEGER NOT NULL,
    "sourcePageEnd" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Kiho_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterKiho" (
    "characterId" TEXT NOT NULL,
    "kihoId" TEXT NOT NULL,
    "origin" "KihoOrigin" NOT NULL,
    "schoolId" TEXT,
    "schoolRank" INTEGER,
    "insightRank" INTEGER,
    "experienceEntryId" TEXT,

    CONSTRAINT "CharacterKiho_pkey" PRIMARY KEY ("characterId","kihoId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Kiho_slug_key" ON "Kiho"("slug");

-- CreateIndex
CREATE INDEX "Kiho_sourcebookId_idx" ON "Kiho"("sourcebookId");

-- CreateIndex
CREATE INDEX "Kiho_ring_masteryLevel_idx" ON "Kiho"("ring", "masteryLevel");

-- CreateIndex
CREATE INDEX "CharacterKiho_kihoId_idx" ON "CharacterKiho"("kihoId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterKiho_characterId_experienceEntryId_key" ON "CharacterKiho"("characterId", "experienceEntryId");

-- AddForeignKey
ALTER TABLE "Kiho" ADD CONSTRAINT "Kiho_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterKiho" ADD CONSTRAINT "CharacterKiho_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterKiho" ADD CONSTRAINT "CharacterKiho_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterKiho" ADD CONSTRAINT "CharacterKiho_kihoId_fkey" FOREIGN KEY ("kihoId") REFERENCES "Kiho"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterKiho" ADD CONSTRAINT "CharacterKiho_characterId_experienceEntryId_fkey" FOREIGN KEY ("characterId", "experienceEntryId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

