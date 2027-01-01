BEGIN;
CREATE TABLE "HonorAction" (
  "id" INTEGER PRIMARY KEY,
  "label" TEXT NOT NULL,
  "points" INTEGER[] NOT NULL CHECK (cardinality("points") = 6)
);

CREATE TABLE "CharacterHonorEntry" (
  "id" SERIAL PRIMARY KEY,
  "characterId" TEXT NOT NULL REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "actionId" INTEGER REFERENCES "HonorAction"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reason" TEXT NOT NULL,
  "before" INTEGER CHECK ("before" BETWEEN 0 AND 100),
  "after" INTEGER NOT NULL CHECK ("after" BETWEEN 0 AND 100),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CharacterHonorEntry_characterId_id_idx" ON "CharacterHonorEntry"("characterId", "id");

-- L5R 4e Core Rulebook, table 2.1, p. 91. Ranks 0, 1–2, 3–4, 5–6, 7–8, 9–10.
INSERT INTO "HonorAction" ("id", "label", "points") VALUES
(1, 'Accepter un pot-de-vin', ARRAY[0,0,-3,-4,-7,-8]),
(2, 'Assumer la responsabilité d’un acte honteux d’un supérieur', ARRAY[8,7,6,4,3,3]),
(3, 'Reconnaître la supériorité d’un adversaire', ARRAY[5,4,4,2,2,0]),
(4, 'Venir en aide à un ennemi blessé', ARRAY[9,8,6,6,5,3]),
(5, 'Se rendre complice d’un crime odieux', ARRAY[-1,-4,-8,-12,-16,-20]),
(6, 'Se rendre complice d’un délit mineur', ARRAY[0,-1,-4,-4,-8,-8]),
(7, 'Commettre un manquement blasphématoire à l’étiquette', ARRAY[-1,-6,-10,-10,-16,-20]),
(8, 'Commettre un manquement grave à l’étiquette', ARRAY[0,-2,-2,-2,-6,-6]),
(9, 'Commettre un manquement mineur à l’étiquette', ARRAY[0,0,-1,-2,-2,-2]),
(10, 'Manquer de loyauté envers son seigneur, son conjoint ou un supérieur', ARRAY[0,-2,-6,-10,-14,-18]),
(11, 'Commettre un crime à la suite d’une tromperie', ARRAY[-1,-4,-8,-12,-16,-18]),
(12, 'Agir déloyalement à la suite d’une tromperie', ARRAY[0,-2,-4,-6,-10,-14]),
(13, 'Agir sottement à la suite d’une tromperie', ARRAY[0,-2,-4,-4,-6,-8]),
(14, 'Désobéir à un ordre de son seigneur', ARRAY[0,-2,-2,-6,-6,-10]),
(15, 'Tolérer une insulte envers ses ancêtres', ARRAY[0,-2,-4,-4,-6,-8]),
(16, 'Supporter une insulte personnelle', ARRAY[2,2,2,0,0,2]),
(17, 'Tolérer une insulte envers sa famille ou son clan', ARRAY[0,0,-2,-2,-4,-4]),
(18, 'Affronter un adversaire supérieur au nom de sa famille', ARRAY[8,6,5,4,3,2]),
(19, 'Fuir le combat', ARRAY[0,-2,-4,-6,-8,-10]),
(20, 'Obéir aux ordres malgré ses réserves personnelles', ARRAY[6,4,0,0,-2,-4]),
(21, 'Tenir une promesse au prix d’un grand sacrifice personnel', ARRAY[10,8,6,4,2,0]),
(22, 'Faire un rapport véridique à son propre détriment', ARRAY[8,6,4,2,0,0]),
(23, 'Mentir pour améliorer sa réputation', ARRAY[0,-2,-4,-6,-8,-10]),
(24, 'Pousser autrui à se déshonorer par la manipulation', ARRAY[0,-2,-4,-6,-8,-10]),
(25, 'Fermer les yeux par politesse sur la conduite déshonorante d’autrui', ARRAY[3,2,0,0,-2,-2]),
(26, 'Défendre les intérêts de son clan, de sa famille ou de son seigneur en prenant de grands risques personnels', ARRAY[8,8,6,6,4,2]),
(27, 'Faire preuve de bonté envers une personne de statut inférieur', ARRAY[6,6,4,4,2,2]),
(28, 'Faire preuve d’une courtoisie sincère envers ses ennemis ou rivaux', ARRAY[9,7,5,2,0,0]),
(29, 'Utiliser une compétence dégradante', ARRAY[0,-1,-2,-3,-6,-9]),
(30, 'Feindre la courtoisie pour prendre l’avantage sur un ennemi', ARRAY[0,0,-2,-6,-10,-10]);
COMMIT;
