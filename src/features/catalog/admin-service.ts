import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { storedTattooSchema } from "@/rules-engine/tattoos";
import { CatalogError, parseEntry, type Target } from "./admin-schema";

type DB = Prisma.TransactionClient;

export async function requireAdmin(db: DB, userId: string | undefined) {
  if (
    !userId ||
    (await db.user.findUnique({ where: { id: userId }, select: { role: true } }))?.role !== "ADMIN"
  )
    throw new CatalogError("Accès réservé aux administrateurs.");
}

export function traitKind(category: "avantages" | "desavantages") {
  return category === "avantages" ? "ADVANTAGE" : "DISADVANTAGE";
}

export async function readEntry(
  db: DB,
  { category, id }: Target,
): Promise<Record<string, unknown>> {
  if (!id) return { playable: true };
  const where = { id };
  switch (category) {
    case "clans":
      return db.affiliation.findUniqueOrThrow({ where });
    case "familles": {
      const profile = await db.familyProfile.findUnique({ where, include: { family: true } });
      if (!profile) return db.family.findUniqueOrThrow({ where: { id, profiles: { none: {} } } });
      return { ...profile, name: profile.family.name, kind: profile.family.kind };
    }
    case "ecoles": {
      const row = await db.school.findUniqueOrThrow({ where, include: { affiliations: true } });
      return { ...row, affiliationIds: row.affiliations.map((a) => a.affiliationId) };
    }
    case "competences":
      return db.skill.findUniqueOrThrow({ where });
    case "avantages":
    case "desavantages":
      return db.characterTrait.findUniqueOrThrow({ where: { id, kind: traitKind(category) } });
    case "techniques":
      return db.technique.findUniqueOrThrow({ where });
    case "sorts":
      return db.spell.findUniqueOrThrow({ where });
    case "kihos":
      return db.kiho.findUniqueOrThrow({ where });
    case "katas": {
      const row = await db.kata.findUniqueOrThrow({ where, include: { schools: true } });
      return { ...row, schoolIds: row.schools.map((s) => s.schoolId) };
    }
    case "tatouages": {
      const row = storedTattooSchema.parse(await db.tattoo.findUniqueOrThrow({ where }));
      return {
        ...row,
        mode:
          row.rules.intervalDays === 7
            ? "PHOENIX"
            : row.rules.intervalDays === 3
              ? "OCEAN"
              : row.rules.duration,
      };
    }
  }
}

export async function saveEntry(db: DB, { category, id }: Target, form: FormData) {
  const slug = "catalogue-" + randomUUID();
  switch (category) {
    case "clans": {
      const data = parseEntry(category, form);
      return id
        ? db.affiliation.update({ where: { id }, data })
        : db.affiliation.create({ data: { ...data, slug } });
    }
    case "familles": {
      const { name, kind, ...data } = parseEntry(category, form);
      const profile = id ? await db.familyProfile.findUnique({ where: { id } }) : null;
      if (profile) {
        await db.family.update({ where: { id: profile.familyId }, data: { name, kind } });
        return db.familyProfile.update({ where: { id: profile.id }, data });
      }
      const family = id
        ? await db.family.update({ where: { id, profiles: { none: {} } }, data: { name, kind } })
        : await db.family.create({ data: { name, kind, slug } });
      return db.familyProfile.create({ data: { ...data, slug, familyId: family.id } });
    }
    case "ecoles": {
      const { affiliationIds, ...data } = parseEntry(category, form);
      const school = id
        ? await db.school.update({ where: { id }, data })
        : await db.school.create({ data: { ...data, slug } });
      if (id) {
        const removed = { schoolId: id, affiliationId: { notIn: affiliationIds } };
        if (
          await db.schoolAffiliation.findFirst({
            where: {
              ...removed,
              OR: [
                { familyLinks: { some: {} } },
                { kind: "HISTORICAL_REUSE" },
                { sourcebookId: { not: null } },
                { validFromYear: { not: null } },
                { validUntilYear: { not: null } },
                { context: { not: null } },
              ],
            },
          })
        )
          throw new CatalogError(
            "Impossible de retirer une affiliation documentée ou liée à une famille.",
          );
        await db.schoolAffiliation.deleteMany({ where: removed });
      }
      await db.schoolAffiliation.createMany({
        data: affiliationIds.map((affiliationId) => ({ schoolId: school.id, affiliationId })),
        skipDuplicates: true,
      });
      return school;
    }
    case "competences": {
      const data = parseEntry(category, form);
      return id
        ? db.skill.update({ where: { id }, data })
        : db.skill.create({ data: { ...data, slug, effectGroups: [] } });
    }
    case "avantages":
    case "desavantages": {
      const data = parseEntry(category, form);
      const kind = traitKind(category);
      return id
        ? db.characterTrait.update({ where: { id, kind }, data })
        : db.characterTrait.create({ data: { ...data, kind, slug } });
    }
    case "techniques": {
      const data = parseEntry(category, form);
      return id
        ? db.technique.update({ where: { id }, data })
        : db.technique.create({ data: { ...data, slug } });
    }
    case "sorts": {
      const data = parseEntry(category, form);
      return id
        ? db.spell.update({ where: { id }, data })
        : db.spell.create({ data: { ...data, slug } });
    }
    case "kihos": {
      const data = parseEntry(category, form);
      return id
        ? db.kiho.update({ where: { id }, data })
        : db.kiho.create({ data: { ...data, slug } });
    }
    case "katas": {
      const { schoolIds, ...data } = parseEntry(category, form);
      const create = schoolIds.map((schoolId) => ({ schoolId }));
      return id
        ? db.kata.update({ where: { id }, data: { ...data, schools: { deleteMany: {}, create } } })
        : db.kata.create({ data: { ...data, slug, schools: { create } } });
    }
    case "tatouages": {
      const { mode, ...fields } = parseEntry(category, form);
      const rules = storedTattooSchema.shape.rules.parse({
        duration: mode === "PHOENIX" || mode === "OCEAN" ? "INSTANT" : mode,
        intervalDays: mode === "PHOENIX" ? 7 : mode === "OCEAN" ? 3 : null,
        trigger:
          mode === "PHOENIX" ? "DOWN_WITH_VOID" : mode === "PERMANENT" ? "PASSIVE" : "FREE_ACTION",
      });
      const data = { ...fields, rules };
      return id
        ? db.tattoo.update({ where: { id }, data })
        : db.tattoo.create({ data: { ...data, slug, id: slug } });
    }
  }
}

export async function removeEntry(db: DB, { category, id }: Target) {
  if (!id) throw new CatalogError("Entrée manquante.");
  const where = { id };
  switch (category) {
    case "clans":
      return db.affiliation.delete({ where });
    case "familles": {
      const profile = await db.familyProfile.findUnique({ where });
      if (!profile) return db.family.delete({ where: { id, profiles: { none: {} } } });
      await db.familyProfile.delete({ where });
      await db.family.deleteMany({ where: { id: profile.familyId, profiles: { none: {} } } });
      return profile;
    }
    case "ecoles":
      if (await db.technique.count({ where: { schoolId: id } }))
        throw new CatalogError("Cette école possède encore des techniques.");
      return db.school.delete({ where });
    case "competences":
      return db.skill.delete({ where });
    case "avantages":
    case "desavantages":
      return db.characterTrait.delete({ where: { id, kind: traitKind(category) } });
    case "techniques": {
      const used = await db.characterRulesSnapshot.findFirst({
        where: {
          OR: [
            { data: { path: ["freeTechniqueIds"], array_contains: [id] } },
            { data: { path: ["learnedTechniques"], array_contains: [{ id }] } },
          ],
        },
        select: { characterId: true },
      });
      if (
        used ||
        (await db.characterSchoolStep.findFirst({
          where: { school: { techniques: { some: { id, OR: [{ rank: null }, { rank: 1 }] } } } },
        }))
      )
        throw new CatalogError("Cette technique est utilisée par un personnage.");
      return db.technique.delete({ where });
    }
    case "sorts":
      return db.spell.delete({ where });
    case "kihos":
      return db.kiho.delete({ where });
    case "katas":
      return db.kata.delete({ where });
    case "tatouages":
      return db.tattoo.delete({ where });
  }
}
