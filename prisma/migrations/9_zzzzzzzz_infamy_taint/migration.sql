BEGIN;
ALTER TABLE "Character"
  ADD COLUMN "infamy" DECIMAL(3,1) NOT NULL DEFAULT 0,
  ADD COLUMN "taint" DECIMAL(3,1) NOT NULL DEFAULT 0;

-- Core Rulebook pp. 148, 160, 162. Preserve Glory edited during play.
WITH starting AS (
  SELECT s."characterId",
    CASE WHEN bool_or(t.slug = 'fame') THEN 2 ELSE 1 END AS glory,
    bool_or(t.slug = 'infamous') AS infamous,
    bool_or(t.slug = 'shadowlands-taint') AS tainted
  FROM "CharacterTraitSelection" s
  JOIN "CharacterTrait" t ON t.id = s."traitId"
  WHERE s.phase = 'CREATION' AND t.slug IN ('fame', 'infamous', 'shadowlands-taint')
  GROUP BY s."characterId"
)
UPDATE "Character" c SET
  "taint" = CASE WHEN starting.tainted THEN 0.5 ELSE 0 END,
  "infamy" = CASE WHEN starting.infamous THEN starting.glory ELSE 0 END,
  "glory" = CASE WHEN starting.infamous AND c.glory = starting.glory THEN 0 ELSE c.glory END
FROM starting
WHERE c.id = starting."characterId" AND c."finalizedAt" IS NOT NULL
  AND (starting.infamous OR starting.tainted);
COMMIT;
