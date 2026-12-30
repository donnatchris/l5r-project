BEGIN;

ALTER TABLE "Skill" ADD COLUMN "supersededById" TEXT;
ALTER TABLE "Skill" ADD CONSTRAINT "Skill_supersededById_fkey"
    FOREIGN KEY ("supersededById") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Les installations neuves n'ont encore aucune compétence à reprendre.
UPDATE "Skill" AS target
SET "description" = old."description",
    "category" = old."category",
    "group" = old."group",
    "usualAttributes" = old."usualAttributes",
    "emphasisMode" = old."emphasisMode",
    "sourcePageStart" = old."sourcePageStart",
    "sourcePageEnd" = old."sourcePageEnd",
    "reviewNote" = NULL
FROM "Skill" AS old
WHERE target."id" = 'l5r-4e-core-skill-theology'
  AND old."id" = 'l5r-4e-core-skill-lore-theology';

UPDATE "Skill" AS old SET "supersededById" = target."id"
FROM (VALUES
    ('l5r-4e-core-skill-lore-theology', 'l5r-4e-core-skill-theology'),
    ('l5r-4e-core-skill-craft-tattooing', 'l5r-4e-core-skill-artisan-tattooing')
) AS pair(old_id, new_id)
JOIN "Skill" AS target ON target."id" = pair.new_id
WHERE old."id" = pair.old_id;

-- La FK composée propage la nouvelle paire compétence/spécialisation aux écoles.
UPDATE "SkillEmphasis" AS emphasis
SET "skillId" = old."supersededById", "id" = old."supersededById" || '-' || emphasis."slug"
FROM "Skill" AS old
WHERE emphasis."skillId" = old."id" AND old."supersededById" IS NOT NULL;

UPDATE "SkillMasteryAbility" AS mastery
SET "skillId" = old."supersededById"
FROM "Skill" AS old
WHERE mastery."skillId" = old."id" AND old."supersededById" IS NOT NULL;

UPDATE "SchoolStartingSkill" AS school_grant
SET "skillId" = old."supersededById"
FROM "Skill" AS old
WHERE school_grant."skillId" = old."id" AND old."supersededById" IS NOT NULL;

UPDATE "SchoolSkillRequirement" AS requirement
SET "skillId" = old."supersededById"
FROM "Skill" AS old
WHERE requirement."skillId" = old."id" AND old."supersededById" IS NOT NULL;

CREATE FUNCTION pg_temp.canonical_skill_names(value TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE STRICT AS $$
    SELECT replace(replace(replace(replace(value,
        'Lore: Theology', 'Theology'),
        'Craft: Tattooing', 'Artisan: Tattooing'),
        'Connaissance : théologie', 'Théologie'),
        'Artisanat : tatouage', 'Art : Tatouage');
$$;

UPDATE "School"
SET "startingSkills" = pg_temp.canonical_skill_names("startingSkills"::TEXT)::JSONB,
    "prerequisites" = pg_temp.canonical_skill_names("prerequisites"::TEXT)::JSONB,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "sourcebookId" = 'l5r-4e-core' AND (
    "startingSkills"::TEXT <> pg_temp.canonical_skill_names("startingSkills"::TEXT) OR
    "prerequisites"::TEXT <> pg_temp.canonical_skill_names("prerequisites"::TEXT)
);

UPDATE "Technique"
SET "description" = pg_temp.canonical_skill_names("description"),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "sourcebookId" = 'l5r-4e-core'
  AND "description" <> pg_temp.canonical_skill_names("description");

COMMIT;
