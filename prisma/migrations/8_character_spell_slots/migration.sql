CREATE TABLE "CharacterSpellSlotUse" (
    "characterId" TEXT NOT NULL,
    "ring" "Ring" NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "CharacterSpellSlotUse_pkey" PRIMARY KEY ("characterId", "ring", "position"),
    CONSTRAINT "CharacterSpellSlotUse_position_check" CHECK ("position" > 0),
    CONSTRAINT "CharacterSpellSlotUse_characterId_fkey"
        FOREIGN KEY ("characterId") REFERENCES "Character"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);
