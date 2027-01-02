-- AlterTable
ALTER TABLE "CharacterEquipment" ADD COLUMN     "custom" JSONB,
ADD COLUMN     "equipmentId" TEXT;

-- CreateTable
CREATE TABLE "Equipment" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "profile" JSONB NOT NULL,
    "sourcebookId" TEXT NOT NULL,
    "sourcePageStart" INTEGER NOT NULL,
    "sourcePageEnd" INTEGER,

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_slug_key" ON "Equipment"("slug");

-- CreateIndex
CREATE INDEX "Equipment_sourcebookId_idx" ON "Equipment"("sourcebookId");

-- CreateIndex
CREATE INDEX "CharacterEquipment_equipmentId_idx" ON "CharacterEquipment"("equipmentId");

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_sourcebookId_fkey" FOREIGN KEY ("sourcebookId") REFERENCES "Sourcebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterEquipment" ADD CONSTRAINT "CharacterEquipment_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

