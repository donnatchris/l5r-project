BEGIN;

CREATE UNIQUE INDEX "CharacterTraitSelection_characterId_id_key"
    ON "CharacterTraitSelection"("characterId", "id");

CREATE TABLE "CharacterSchoolTransition" (
    "characterId" TEXT NOT NULL,
    "traitSelectionId" TEXT NOT NULL,
    "targetSchoolId" TEXT NOT NULL,
    "nextInsightRank" INTEGER NOT NULL,
    "activatedAt" TIMESTAMP(3),
    CONSTRAINT "CharacterSchoolTransition_pkey" PRIMARY KEY ("characterId", "traitSelectionId"),
    CONSTRAINT "CharacterSchoolTransition_nextInsightRank_check" CHECK ("nextInsightRank" >= 2),
    CONSTRAINT "CharacterSchoolTransition_selection_fkey"
        FOREIGN KEY ("characterId", "traitSelectionId")
        REFERENCES "CharacterTraitSelection"("characterId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacterSchoolTransition_targetSchoolId_fkey"
        FOREIGN KEY ("targetSchoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "CharacterSchoolTransition_targetSchoolId_idx"
    ON "CharacterSchoolTransition"("targetSchoolId");
CREATE UNIQUE INDEX "CharacterSchoolTransition_one_pending"
    ON "CharacterSchoolTransition"("characterId") WHERE "activatedAt" IS NULL;

-- Book of Fire, p. 148. The existing skill catalog supplies Kolat and maho.
INSERT INTO "Skill" ("id", "slug", "name", "originalName", "description", "usualAttributes",
    "emphasisMode", "sourcebookId", "sourcePageStart", "category", "group")
SELECT 'l5r-4e-core-skill-lore-gozoku', 'lore-gozoku', 'Connaissance : Gozoku', 'Lore: Gozoku',
    'Connaissance de la conspiration Gozoku.', ARRAY['INTELLIGENCE']::"Attribute"[],
    'UNSPECIFIED'::"SkillEmphasisMode", id, 148, 'HIGH'::"SkillCategory", 'LORE'::"SkillGroup"
FROM "Sourcebook" WHERE id = 'l5r-4e-core'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "Skill" ("id", "slug", "name", "originalName", "description", "usualAttributes",
    "emphasisMode", "sourcebookId", "sourcePageStart", "group")
SELECT 'l5r-4e-core-skill-craft-explosives', 'craft-explosives', 'Artisanat : explosifs', 'Craft: Explosives',
    'Compétence citée dans le choix de Savoir interdit, p. 148 du livre de base.', ARRAY[]::"Attribute"[],
    'UNSPECIFIED'::"SkillEmphasisMode", id, 148, 'CRAFT'::"SkillGroup"
FROM "Sourcebook" WHERE id = 'l5r-4e-core'
ON CONFLICT ("slug") DO NOTHING;

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"holding","options":[{"key":"village","points":8},{"key":"large-village","points":15},{"key":"unique-holding","points":18},{"key":"town","points":20},{"key":"city","points":25},{"key":"province","points":30}]}]},"share":{"key":"contribution","label":"Part personnelle"}}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"holding","label":"Domaine","options":[{"key":"village","label":"Village"},{"key":"large-village","label":"Grand village"},{"key":"unique-holding","label":"Domaine particulier"},{"key":"town","label":"Bourg"},{"key":"city","label":"Ville"},{"key":"province","label":"Province"}]}]$json$::jsonb,
    "prerequisites" = NULL,
    "effects" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'gentry' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 5,
    "pricing" = NULL,
    "choices" = $json$[{"kind":"OPTIONS","key":"subject","label":"Sujet","options":[{"key":"gaijin-pepper","label":"Poudre gaijin"},{"key":"gozoku","label":"Gozoku"},{"key":"kolat","label":"Kolat"},{"key":"lying-darkness","label":"Ténèbres menteuses"},{"key":"maho","label":"Maho"},{"key":"other","label":"Autre sujet convenu"}]},{"kind":"TEXT","key":"subject-detail","label":"Sujet convenu","when":{"key":"subject","value":"other"}}]$json$::jsonb,
    "prerequisites" = $json${"gmAgreement":true}$json$::jsonb,
    "effects" = $json$[{"kind":"FREE_SKILL_RANK","skillSlug":"craft-explosives","when":{"key":"subject","value":"gaijin-pepper"}},{"kind":"FREE_SKILL_RANK","skillSlug":"lore-gozoku","when":{"key":"subject","value":"gozoku"}},{"kind":"FREE_SKILL_RANK","skillSlug":"lore-kolat","when":{"key":"subject","value":"kolat"}},{"kind":"FREE_SKILL_RANK","skillSlug":"lore-maho","when":{"key":"subject","value":"maho"}},{"kind":"EQUIPMENT","name":"Petit sachet de poudre gaijin","when":{"key":"subject","value":"gaijin-pepper"}}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'forbidden-knowledge' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 5,
    "pricing" = $json${"modifiers":[{"kind":"SET","when":{"affiliationSlugs":["dragon-clan"]},"points":4}]}$json$::jsonb,
    "choices" = NULL,
    "prerequisites" = $json${"requiresSchoolTypes":["MONK","SHUGENJA"],"excludesMonasticBrotherhood":true}$json$::jsonb,
    "effects" = $json$[{"kind":"KIHO_RATE"}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'friend-of-the-brotherhood' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 5,
    "pricing" = NULL,
    "choices" = $json$[{"kind":"TEXT","key":"spouse","label":"Conjoint impérial"}]$json$::jsonb,
    "prerequisites" = NULL,
    "effects" = $json$[{"kind":"STATUS","delta":0.5}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'imperial-spouse' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 5,
    "pricing" = $json${"adjudicatedExtra":{"key":"heirloom-extra","label":"Surcoût convenu avec le MJ"}}$json$::jsonb,
    "choices" = $json$[{"kind":"TEXT","key":"heirloom","label":"Objet ancestral"}]$json$::jsonb,
    "prerequisites" = NULL,
    "effects" = $json$[{"kind":"HEIRLOOM","key":"heirloom"}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'inheritance' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 7,
    "pricing" = NULL,
    "choices" = $json$[{"kind":"OPTIONS","key":"gift","label":"Don intérieur","options":[{"key":"animal-ken","label":"Affinité avec les animaux"},{"key":"empathy","label":"Empathie"},{"key":"foresight","label":"Prévoyance"},{"key":"lesser-prophecy","label":"Prophétie mineure"},{"key":"spirit-touch","label":"Toucher spirituel"},{"key":"other","label":"Autre don convenu"}]},{"kind":"TEXT","key":"gift-detail","label":"Don convenu","when":{"key":"gift","value":"other"}}]$json$::jsonb,
    "prerequisites" = $json${"gmAgreement":true}$json$::jsonb,
    "effects" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'inner-gift' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 10,
    "pricing" = NULL,
    "choices" = NULL,
    "prerequisites" = $json${"campaignOnly":true,"gmAgreement":true}$json$::jsonb,
    "effects" = $json$[{"kind":"SCHOOL_TRANSITION"}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'multiple-schools' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"realm","options":[{"key":"chikushudo","points":5},{"key":"gaki-do","points":5},{"key":"jigoku","points":5},{"key":"maigo-no-musha","points":5},{"key":"meido","points":5},{"key":"sakkaku","points":5},{"key":"tengoku","points":5},{"key":"toshigoku","points":8},{"key":"yomi","points":7},{"key":"yume-do","points":5}]}]},"modifiers":[{"kind":"ADJUST","when":{"schoolTypes":["SHUGENJA"]},"delta":-1}]}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"realm","label":"Royaume spirituel","options":[{"key":"chikushudo","label":"Chikushudo"},{"key":"gaki-do","label":"Gaki-do"},{"key":"jigoku","label":"Jigoku"},{"key":"maigo-no-musha","label":"Maigo no Musha"},{"key":"meido","label":"Meido"},{"key":"sakkaku","label":"Sakkaku"},{"key":"tengoku","label":"Tengoku"},{"key":"toshigoku","label":"Toshigoku"},{"key":"yomi","label":"Yomi"},{"key":"yume-do","label":"Yume-do"}]},{"kind":"SKILL","key":"yomi-skill","label":"Compétence d’école","schoolSkill":true,"when":{"key":"realm","value":"yomi"}}]$json$::jsonb,
    "prerequisites" = $json${"excludesTraitSlugs":["cursed-by-the-realm"]}$json$::jsonb,
    "effects" = $json$[{"kind":"REQUIRES_TRAIT","traitSlug":"shadowlands-taint","when":{"key":"realm","value":"jigoku"}}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'touch-of-the-spirit-realms' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 4,
    "pricing" = $json${"modifiers":[{"kind":"SET","when":{"schoolTypes":["SHUGENJA"]},"points":5}]}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"realm","label":"Royaume spirituel","options":[{"key":"chikushudo","label":"Chikushudo"},{"key":"gaki-do","label":"Gaki-do"},{"key":"jigoku","label":"Jigoku"},{"key":"maigo-no-musha","label":"Maigo no Musha"},{"key":"meido","label":"Meido"},{"key":"sakkaku","label":"Sakkaku"},{"key":"tengoku","label":"Tengoku"},{"key":"toshigoku","label":"Toshigoku"},{"key":"yomi","label":"Yomi"},{"key":"yume-do","label":"Yume-do"}]}]$json$::jsonb,
    "prerequisites" = $json${"excludesTraitSlugs":["touch-of-the-spirit-realms"]}$json$::jsonb,
    "effects" = $json$[{"kind":"EXCLUDES_TRAIT","traitSlug":"inheritance","when":{"key":"realm","value":"yomi"}}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'cursed-by-the-realm' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"PER_RANK","key":"rank","points":2}}$json$::jsonb,
    "choices" = $json$[{"kind":"RING","key":"ring","nonDeficient":true}]$json$::jsonb,
    "prerequisites" = $json${"requiresSchoolTypes":["SHUGENJA"]}$json$::jsonb,
    "effects" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'elemental-imbalance' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 3,
    "pricing" = NULL,
    "choices" = $json$[{"kind":"TEXT","key":"betrothed","label":"Nom de la personne fiancée"}]$json$::jsonb,
    "prerequisites" = NULL,
    "effects" = $json$[{"kind":"BETROTHAL","key":"betrothed"}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'blissful-betrothal' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 6,
    "pricing" = NULL,
    "choices" = NULL,
    "prerequisites" = NULL,
    "effects" = $json$[{"kind":"STATUS","delta":1}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'social-position' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = 6,
    "pricing" = NULL,
    "choices" = $json$[{"kind":"ATTRIBUTE","key":"attribute"}]$json$::jsonb,
    "prerequisites" = NULL,
    "effects" = $json$[{"kind":"WEAKNESS","key":"attribute"}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'weakness' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"misfortune","options":[{"key":"secret-love","points":3},{"key":"disfigurement","points":3},{"key":"evil-eye","points":3},{"key":"allergy","points":3},{"key":"lingering-misfortune","points":3},{"key":"unknown-enemy","points":3},{"key":"moto-curse","points":4,"affiliationSlugs":["unicorn-clan"]},{"key":"yogo-curse","points":4,"familyProfileSlugs":["yogo-scorpion"]},{"key":"other","points":3},{"key":"yogo-lineage","points":4}]}]}}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"misfortune","label":"Malheur","options":[{"key":"secret-love","label":"Amour secret"},{"key":"disfigurement","label":"Défiguration"},{"key":"evil-eye","label":"Mauvais œil"},{"key":"allergy","label":"Allergie"},{"key":"lingering-misfortune","label":"Malheur latent"},{"key":"unknown-enemy","label":"Ennemi inconnu"},{"key":"moto-curse","label":"Malédiction des Moto"},{"key":"yogo-curse","label":"Malédiction des Yogo"},{"key":"other","label":"Autre malheur convenu avec le MJ"},{"key":"yogo-lineage","label":"Malédiction des Yogo (lignée confirmée par le MJ)"}]},{"kind":"TEXT","key":"misfortune-detail","when":{"key":"misfortune","value":"other"},"label":"Malheur convenu avec le MJ"},{"kind":"TEXT","key":"yogo-lineage-detail","label":"Lignée Yogo confirmée par le MJ","when":{"key":"misfortune","value":"yogo-lineage"}}]$json$::jsonb,
    "prerequisites" = $json${"gmAgreementFor":{"key":"misfortune","value":"yogo-lineage"}}$json$::jsonb,
    "effects" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'bad-fortune' AND "sourcebookId" = 'l5r-4e-core';

COMMIT;
