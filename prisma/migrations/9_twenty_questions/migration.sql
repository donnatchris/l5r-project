CREATE TABLE "CharacterQuestion" (
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    CONSTRAINT "CharacterQuestion_pkey" PRIMARY KEY ("position"),
    CONSTRAINT "CharacterQuestion_position_check" CHECK ("position" BETWEEN 1 AND 20)
);

CREATE TABLE "CharacterQuestionAnswer" (
    "characterId" TEXT NOT NULL,
    "questionPosition" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    CONSTRAINT "CharacterQuestionAnswer_pkey" PRIMARY KEY ("characterId", "questionPosition"),
    CONSTRAINT "CharacterQuestionAnswer_characterId_fkey"
        FOREIGN KEY ("characterId") REFERENCES "Character"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacterQuestionAnswer_questionPosition_fkey"
        FOREIGN KEY ("questionPosition") REFERENCES "CharacterQuestion"("position")
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "CharacterQuestionAnswer_questionPosition_idx"
    ON "CharacterQuestionAnswer"("questionPosition");
