-- CreateEnum
CREATE TYPE "TattooOrigin" AS ENUM ('SCHOOL', 'FREE');

-- CreateTable
CREATE TABLE "Tattoo" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rules" JSONB NOT NULL,
    "sourcePage" INTEGER NOT NULL,
    "sourcebookId" TEXT NOT NULL,

    CONSTRAINT "Tattoo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterTattoo" (
    "characterId" TEXT NOT NULL,
    "tattooId" TEXT NOT NULL,
    "origin" "TattooOrigin" NOT NULL,
    "schoolRank" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "experienceEntryId" TEXT,

    CONSTRAINT "CharacterTattoo_pkey" PRIMARY KEY ("characterId","tattooId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tattoo_slug_key" ON "Tattoo"("slug");

-- CreateIndex
CREATE INDEX "Tattoo_sourcebookId_idx" ON "Tattoo"("sourcebookId");

-- CreateIndex
CREATE INDEX "CharacterTattoo_tattooId_idx" ON "CharacterTattoo"("tattooId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterTattoo_characterId_experienceEntryId_key" ON "CharacterTattoo"("characterId", "experienceEntryId");

-- AddForeignKey
ALTER TABLE "Tattoo" ADD CONSTRAINT "Tattoo_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterTattoo" ADD CONSTRAINT "CharacterTattoo_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterTattoo" ADD CONSTRAINT "CharacterTattoo_tattooId_fkey" FOREIGN KEY ("tattooId") REFERENCES "Tattoo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterTattoo" ADD CONSTRAINT "CharacterTattoo_characterId_experienceEntryId_fkey" FOREIGN KEY ("characterId", "experienceEntryId") REFERENCES "CharacterExperienceEntry"("characterId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "CharacterTattoo" ADD CONSTRAINT "CharacterTattoo_origin_check" CHECK (
  ("origin" = 'SCHOOL' AND "schoolRank" IS NOT NULL AND "schoolRank" IN (1,3,5) AND "experienceEntryId" IS NULL)
  OR ("origin" = 'FREE' AND "schoolRank" IS NULL)
);
