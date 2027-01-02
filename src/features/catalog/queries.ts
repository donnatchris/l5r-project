import { listSourcebooks } from "@/lib/sourcebooks";
import { loadEquipment } from "../character-sheet/equipment-service";
import { equipmentFacts } from "./equipment-details";
import { categoryLabels } from "@/rules-engine/equipment-schema";
import type { Prisma } from "@/generated/prisma/client";
import { skillCategories } from "../skill-categories";
import { prisma } from "@/lib/prisma";
import { source } from "../character-builder/catalog-service";
import { attributeLabels } from "../character-builder/components/fields";
import { freeCatalog } from "../character-sheet/free-catalog";
import type { Category } from "./categories";
import type { Option } from "./catalog-list";
import { traitSubtitle } from "./catalog-order";
import { kihoType } from "./kiho-details";

const name = { select: { name: true } } as const;
const entry = { id: true, name: true, description: true } as const;
const printed = { ...entry, sourcebook: name, sourcePageStart: true, sourcePageEnd: true } as const;
export const skillOptionFields = {
  ...printed,
  category: true,
  usualAttributes: true,
  emphases: { select: { name: true }, orderBy: { name: "asc" } },
  masteries: {
    select: { rank: true, description: true, sourcebook: name, sourcePage: true },
    orderBy: { rank: "asc" },
  },
} satisfies Prisma.SkillSelect;

export function skillOption(r: Prisma.SkillGetPayload<{ select: typeof skillOptionFields }>) {
  return {
    category: r.category,
    id: r.id,
    name: r.name,
    source: source(r),
    subtitle: join(
      r.category && skillCategories[r.category],
      r.usualAttributes.map((a) => attributeLabels[a]).join(", "),
      r.emphases.length ? "Spécialisations — " + r.emphases.map((e) => e.name).join(", ") : null,
    ),
    description: [
      r.description,
      ...r.masteries.map(
        (m) => `Rang ${m.rank} — ${m.description} (${m.sourcebook.name}, p. ${m.sourcePage})`,
      ),
    ].join("\n\n"),
  };
}

export const schoolTypes = {
  ARTISAN: "Artisan",
  BUSHI: "Bushi",
  COURTIER: "Courtisan",
  MONK: "Moine",
  NINJA: "Ninja",
  SHUGENJA: "Shugenja",
};
export const schoolCategories = {
  BASIC: "École de base",
  ADVANCED: "École avancée",
  ALTERNATE_PATH: "Voie alternative",
};
export { skillCategories };
export const affiliations = {
  MAJOR_CLAN: "Clan majeur",
  MINOR_CLAN: "Clan mineur",
  UNCLASSIFIED_CLAN: "Clan",
  IMPERIAL_FAMILIES: "Familles impériales",
  MONASTIC_BROTHERHOOD: "Confrérie monastique",
  INDEPENDENT: "Indépendant",
  OTHER: "Autre",
};

function join(...parts: (string | null | undefined)[]) {
  return parts.filter(Boolean).join(" · ");
}

const schoolSelect = {
  ...printed,
  category: true,
  types: true,
  bonus: true,
  startingHonor: true,
  special: true,
  affiliations: { select: { affiliation: name } },
  techniques: {
    select: { ...entry, rank: true, sourcebook: name, sourcePage: true },
    orderBy: [{ rank: "asc" }, { name: "asc" }],
  },
} satisfies Prisma.SchoolSelect;

function schoolOption(r: Prisma.SchoolGetPayload<{ select: typeof schoolSelect }>) {
  return {
    id: r.id,
    name: r.name,
    source: source(r),
    subtitle: schoolCategories[r.category],
    facts: {
      "Type d’école": r.types.map((t) => schoolTypes[t]).join(", "),
      Affiliation: r.affiliations.map((a) => a.affiliation.name).join(", "),
      "Bonus de trait": r.bonus && "+1 " + attributeLabels[r.bonus],
      "Honneur initial": r.startingHonor?.toFixed(1).replace(".", ","),
    },
    description: [r.description, r.special].filter(Boolean).join("\n\n"),
    schoolTechniques: r.techniques,
  };
}

export async function loadCategory(category: Category): Promise<Option[]> {
  switch (category.slug) {
    case "equipement": {
      const books = await listSourcebooks();
      const [profiles, skills] = await Promise.all([
        loadEquipment(
          prisma,
          books.map((b) => b.id),
        ),
        prisma.skill.findMany({ select: { slug: true, name: true } }),
      ]);
      return profiles
        .filter((p) => p.slug !== "unarmed")
        .map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          subtitle: [categoryLabels[p.category], p.priceText].filter(Boolean).join(" · "),
          facts: equipmentFacts(p, skills),
          description: [
            p.description,
            p.specialRules,
            p.groupRules &&
              p.groupRules + (p.groupSourcePageStart ? ` (p. ${p.groupSourcePageStart})` : ""),
            p.sourceNote,
          ]
            .filter(Boolean)
            .join("\n\n"),
          source: source({
            sourcebook: books.find((b) => b.id === p.sourcebookId) ?? { name: p.sourcebookId },
            sourcePageStart: p.sourcePageStart,
            sourcePageEnd: p.sourcePageEnd ?? null,
          }),
        }));
    }
    case "clans": {
      const rows = await prisma.affiliation.findMany({
        select: {
          ...entry,
          kind: true,
          summary: true,
          motto: true,
          familyProfiles: { select: { family: name } },
          schoolLinks: {
            select: {
              kind: true,
              context: true,
              sourcebook: name,
              sourcePage: true,
              school: { select: schoolSelect },
            },
            orderBy: { school: { name: "asc" } },
          },
        },
      });
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        subtitle: affiliations[r.kind],
        facts: { Devise: r.motto },
        clanSchools: r.schoolLinks.map((link) => ({
          ...schoolOption(link.school),
          historical: link.kind === "HISTORICAL_REUSE",
          context: link.context,
          contextSource:
            link.sourcebook && link.sourcePage != null
              ? { sourcebook: link.sourcebook.name, page: link.sourcePage }
              : undefined,
        })),
        description: [
          r.description || r.summary,
          r.familyProfiles.length
            ? "Familles — " +
              [...new Set(r.familyProfiles.map((p) => p.family.name))].sort().join(", ")
            : null,
        ]
          .filter(Boolean)
          .join("\n\n"),
      }));
    }
    case "familles": {
      const rows = await prisma.family.findMany({
        select: {
          id: true,
          name: true,
          profiles: {
            select: {
              id: true,
              affiliation: name,
              description: true,
              bonus: true,
              context: true,
              sourcebook: name,
              sourcePage: true,
            },
          },
        },
      });
      return rows.flatMap<Option>((family) =>
        family.profiles.length
          ? family.profiles.map((p) => ({
              id: p.id,
              name: family.name,
              subtitle: join(p.affiliation.name, p.bonus && "+1 " + attributeLabels[p.bonus]),
              description: [p.context, p.description].filter(Boolean).join("\n\n"),
              source: { sourcebook: p.sourcebook.name, page: p.sourcePage },
            }))
          : [{ id: family.id, name: family.name }],
      );
    }
    case "ecoles": {
      const rows = await prisma.school.findMany({ select: schoolSelect });
      return rows.map(schoolOption);
    }
    case "competences": {
      const rows = await prisma.skill.findMany({
        select: skillOptionFields,
      });
      return rows.map(skillOption);
    }
    case "avantages":
    case "desavantages": {
      const rows = await prisma.characterTrait.findMany({
        where: { kind: category.slug === "avantages" ? "ADVANTAGE" : "DISADVANTAGE" },
        select: { ...printed, subtype: true, basePoints: true },
      });
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        source: source(r),
        subtype: r.subtype,
        subtitle: traitSubtitle(r),
      }));
    }
    case "sorts": {
      const rows = await prisma.spell.findMany({
        select: {
          ...printed,
          rings: true,
          masteryLevel: true,
          tradition: true,
          keywords: true,
          range: true,
          areaOfEffect: true,
          duration: true,
          raises: true,
          castingTime: true,
        },
      });
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        source: source(r),
        rings: r.rings,
        masteryLevel: r.masteryLevel,
        subtitle: join(r.tradition === "MAHO" ? "Mahō" : "Shugenja", r.keywords.join(", ")),
        description: [
          join(
            "Portée — " + r.range,
            "Zone d’effet — " + r.areaOfEffect,
            "Durée — " + r.duration,
            r.castingTime && "Incantation — " + r.castingTime,
          ),
          "Augmentations — " + r.raises,
          "",
          r.description,
        ].join("\n"),
      }));
    }
    case "katas": {
      const rows = await prisma.kata.findMany({
        select: {
          ...printed,
          ring: true,
          masteryLevel: true,
          schoolAccess: true,
          schools: { select: { school: name } },
        },
      });
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        source: source(r),
        ring: r.ring,
        masteryLevel: r.masteryLevel,
        description: r.description,
        subtitle:
          r.schoolAccess === "ANY_BUSHI"
            ? "Toutes les écoles de bushi"
            : r.schools.map((s) => s.school.name).join(", "),
      }));
    }
    default: {
      const rows = await freeCatalog(prisma, category.kind);
      return rows.map((item) => ({
        ...item,
        subtitle: item.kind === "kiho" ? kihoType(item) : undefined,
      }));
    }
  }
}
