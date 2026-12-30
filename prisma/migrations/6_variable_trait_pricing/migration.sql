BEGIN;

-- Livre de base VO, p. 146, 149, 152–154, 156, 158 et 162.

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"RANGE","key":"target-status-rank","min":0,"max":10,"label":"Rang de Statut de la cible"},"modifiers":[{"kind":"ADJUST","when":{"affiliationSlugs":["scorpion-clan"]},"delta":-1,"minPoints":1}]}$json$::jsonb,
    "choices" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'blackmail' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"holding","options":[{"key":"village","points":8},{"key":"large-village","points":15},{"key":"unique-holding","points":18},{"key":"town","points":20},{"key":"city","points":25},{"key":"province","points":30}]}]}}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"holding","label":"Domaine","options":[{"key":"village","label":"Village"},{"key":"large-village","label":"Grand village"},{"key":"unique-holding","label":"Domaine particulier"},{"key":"town","label":"Bourg"},{"key":"city","label":"Ville"},{"key":"province","label":"Province"}]}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'gentry' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"weapon","options":[{"key":"kaiu-blade","points":6,"affiliationSlugs":["crab-clan"]},{"key":"kakita-blade","points":5,"affiliationSlugs":["crane-clan"]},{"key":"twin-sister-blades","points":3,"affiliationSlugs":["dragon-clan"]},{"key":"akodo-blade","points":6,"affiliationSlugs":["lion-clan"]},{"key":"storm-kama","points":6,"affiliationSlugs":["mantis-clan"]},{"key":"inquisitors-strike","points":6,"affiliationSlugs":["phoenix-clan"]},{"key":"shosuro-blade","points":5,"affiliationSlugs":["scorpion-clan"]},{"key":"black-steel-blade","points":6,"affiliationSlugs":["spider-clan"]},{"key":"moto-scimitar","points":6,"affiliationSlugs":["unicorn-clan"]}]}]}}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"weapon","label":"Arme sacrée","options":[{"key":"kaiu-blade","label":"Lame Kaiu"},{"key":"kakita-blade","label":"Lame Kakita"},{"key":"twin-sister-blades","label":"Lames sœurs jumelles"},{"key":"akodo-blade","label":"Lame Akodo"},{"key":"storm-kama","label":"Kama de la tempête (paire)"},{"key":"inquisitors-strike","label":"Frappe de l’inquisiteur"},{"key":"shosuro-blade","label":"Lame Shosuro"},{"key":"black-steel-blade","label":"Lame d’acier noir"},{"key":"moto-scimitar","label":"Cimeterre Moto"}]}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'sacred-weapon' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"servant-type","options":[{"key":"artisan","points":5},{"key":"attendant","points":5},{"key":"budoka","points":5},{"key":"craftsman","points":5},{"key":"eta-attendant","points":5},{"key":"groom","points":5},{"key":"merchant","points":5},{"key":"scribe","points":5},{"key":"sohei","points":5}]}]},"modifiers":[{"kind":"ADJUST","when":{"affiliationSlugs":["crane-clan"],"option":{"key":"servant-type","value":"artisan"}},"delta":-2},{"kind":"ADJUST","when":{"affiliationSlugs":["scorpion-clan"],"option":{"key":"servant-type","value":"attendant"}},"delta":-2},{"kind":"ADJUST","when":{"affiliationSlugs":["lion-clan"],"option":{"key":"servant-type","value":"budoka"}},"delta":-2},{"kind":"ADJUST","when":{"affiliationSlugs":["dragon-clan"],"option":{"key":"servant-type","value":"craftsman"}},"delta":-2},{"kind":"ADJUST","when":{"affiliationSlugs":["crab-clan"],"option":{"key":"servant-type","value":"eta-attendant"}},"delta":-2},{"kind":"ADJUST","when":{"affiliationSlugs":["unicorn-clan"],"option":{"key":"servant-type","value":"groom"}},"delta":-2},{"kind":"ADJUST","when":{"affiliationSlugs":["mantis-clan"],"option":{"key":"servant-type","value":"merchant"}},"delta":-2},{"kind":"ADJUST","when":{"affiliationSlugs":["phoenix-clan"],"option":{"key":"servant-type","value":"scribe"}},"delta":-2},{"kind":"ADJUST","when":{"affiliationSlugs":["spider-clan"],"option":{"key":"servant-type","value":"sohei"}},"delta":-2}],"extra":{"key":"additional-training","label":"Rangs de compétence et spécialisations supplémentaires","points":3}}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"servant-type","label":"Type de serviteur","options":[{"key":"artisan","label":"Artisan"},{"key":"attendant","label":"Suivant"},{"key":"budoka","label":"Budoka"},{"key":"craftsman","label":"Ouvrier qualifié"},{"key":"eta-attendant","label":"Suivant eta"},{"key":"groom","label":"Palefrenier"},{"key":"merchant","label":"Marchand"},{"key":"scribe","label":"Scribe"},{"key":"sohei","label":"Sohei"}]},{"kind":"TEXT","key":"servant-name","repeatableByValue":true,"label":"Nom du serviteur"}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'servant' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"fortune","options":[{"key":"benten","points":4},{"key":"bishamon","points":5},{"key":"daikoku","points":4},{"key":"ebisu","points":4},{"key":"fukurokujin","points":4},{"key":"hotei","points":4},{"key":"jurojin","points":4}]}]},"modifiers":[{"kind":"ADJUST","when":{"affiliationSlugs":["crane-clan"],"option":{"key":"fortune","value":"benten"}},"delta":-1},{"kind":"ADJUST","when":{"affiliationSlugs":["crab-clan","lion-clan"],"option":{"key":"fortune","value":"bishamon"}},"delta":-1},{"kind":"ADJUST","when":{"affiliationSlugs":["mantis-clan"],"option":{"key":"fortune","value":"daikoku"}},"delta":-1},{"kind":"ADJUST","when":{"affiliationSlugs":["unicorn-clan"],"option":{"key":"fortune","value":"ebisu"}},"delta":-1},{"kind":"ADJUST","when":{"affiliationSlugs":["dragon-clan","phoenix-clan"],"option":{"key":"fortune","value":"fukurokujin"}},"delta":-1},{"kind":"ADJUST","when":{"affiliationSlugs":["scorpion-clan"],"option":{"key":"fortune","value":"jurojin"}},"delta":-1}]}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"fortune","label":"Fortune","options":[{"key":"benten","label":"Benten"},{"key":"bishamon","label":"Bishamon"},{"key":"daikoku","label":"Daikoku"},{"key":"ebisu","label":"Ebisu"},{"key":"fukurokujin","label":"Fukurokujin"},{"key":"hotei","label":"Hotei"},{"key":"jurojin","label":"Jurojin"}]},{"kind":"SKILL","key":"lore-skill","when":{"key":"fortune","value":"fukurokujin"},"skillGroup":"LORE","label":"Compétence de Connaissance"}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'seven-fortunes-blessing' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"misfortune","options":[{"key":"secret-love","points":3},{"key":"disfigurement","points":3},{"key":"evil-eye","points":3},{"key":"allergy","points":3},{"key":"lingering-misfortune","points":3},{"key":"unknown-enemy","points":3},{"key":"moto-curse","points":4,"affiliationSlugs":["unicorn-clan"]},{"key":"yogo-curse","points":4,"familyProfileSlugs":["yogo-scorpion"]},{"key":"other","points":3}]}]}}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"misfortune","label":"Malheur","options":[{"key":"secret-love","label":"Amour secret"},{"key":"disfigurement","label":"Défiguration"},{"key":"evil-eye","label":"Mauvais œil"},{"key":"allergy","label":"Allergie"},{"key":"lingering-misfortune","label":"Malheur latent"},{"key":"unknown-enemy","label":"Ennemi inconnu"},{"key":"moto-curse","label":"Malédiction des Moto"},{"key":"yogo-curse","label":"Malédiction des Yogo"},{"key":"other","label":"Autre malheur convenu avec le MJ"}]},{"kind":"TEXT","key":"misfortune-detail","when":{"key":"misfortune","value":"other"},"label":"Malheur convenu avec le MJ"}]$json$::jsonb,
    "prerequisites" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'bad-fortune' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"dependency","options":[{"key":"2-points","points":2},{"key":"3-points","points":3},{"key":"5-points","points":5},{"key":"6-points","points":6}]}]}}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"dependency","label":"Valeur convenue avec le MJ","options":[{"key":"2-points","label":"2 points"},{"key":"3-points","label":"3 points"},{"key":"5-points","label":"5 points"},{"key":"6-points","label":"6 points"}]},{"kind":"TEXT","key":"dependant-detail","label":"Personne à charge, besoins et fréquence des apparitions"}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'dependant' AND "sourcebookId" = 'l5r-4e-core';

UPDATE "CharacterTrait"
SET "basePoints" = NULL,
    "pricing" = $json${"basis":{"kind":"SUM","parameters":[{"key":"enmity","options":[{"key":"sworn","points":3},{"key":"kharmic","points":5}]}]},"extra":{"key":"higher-insight-ranks","label":"Rangs de Réputation au-dessus de ceux du personnage","points":1}}$json$::jsonb,
    "choices" = $json$[{"kind":"OPTIONS","key":"enmity","label":"Type d’ennemi","options":[{"key":"sworn","label":"Ennemi juré"},{"key":"kharmic","label":"Adversaire kharmique"}]}]$json$::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'sworn-enemy' AND "sourcebookId" = 'l5r-4e-core';

COMMIT;
