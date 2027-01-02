import type {
  AffiliationKind,
  Attribute,
  CharacterTraitKind,
  KataSchoolAccess,
  Ring,
  SchoolAffiliationKind,
  SchoolCategory,
  SchoolType,
  SkillCategory,
  SkillGroup,
  SpellTradition,
} from "@/generated/prisma/enums";
import type {
  CatalogPrerequisites,
  StartingSpells,
  TraitChoices,
  TraitEffects,
  TraitPricing,
} from "./catalog-schemas";
import type { SchoolStartingSkillChoice } from "./skill-schemas";

type Identity = { id: string; slug: string; name: string };
export type Source = { sourcebook: string; page: number; endPage?: number };

type DescribedOption = Identity & { description?: string | null };

export type OriginCatalog = {
  affiliations: (DescribedOption & { primaryColor?: string | null; kind: AffiliationKind })[];
  families: (DescribedOption & {
    affiliationId: string;
    bonus: Attribute | null;
    from: number | null;
    until: number | null;
    review: boolean;
    source: Source;
  })[];
  schools: (DescribedOption & {
    bonus?: Attribute | null;
    category: SchoolCategory;
    types: SchoolType[];
    roninEntry: boolean;
    source: Source;
    links: {
      affiliationId: string;
      kind: SchoolAffiliationKind;
      from: number | null;
      until: number | null;
      familyIds: string[];
      source: Source | null;
    }[];
  })[];
  differentSchool: (Identity & { source: Source }) | null;
};

export type SkillOption = DescribedOption & {
  category: SkillCategory | null;
  group: SkillGroup | null;
  lowUse: boolean;
  emphases: { id: string; name: string }[];
  masteries: { rank: number; description: string; sourcePage: number; effects?: unknown }[];
};

export type TraitOption = Identity & {
  kind: CharacterTraitKind;
  description: string;
  source: Source;
  basePoints: number | null;
  pricing?: TraitPricing;
  choices?: TraitChoices;
  effects?: TraitEffects;
  prerequisites?: CatalogPrerequisites;
};

export type SpellOption = Identity & {
  description: string;
  rings: Ring[];
  tradition: SpellTradition;
  masteryLevel: number;
  source: Source;
  prerequisites?: CatalogPrerequisites;
};

export type KataOption = Identity & {
  description: string;
  ring: Ring;
  masteryLevel: number;
  schoolAccess: KataSchoolAccess;
  source: Source;
  listedSchoolIds: string[];
  listedClanIds: string[];
  prerequisites?: CatalogPrerequisites;
};

export type CreationCatalog = {
  equipmentProfiles: import("../equipment-schema").Equipment[];
  school:
    | null
    | (Identity & {
        bonus: Attribute | null;
        honor: number | null;
        types: SchoolType[];
        affiliationIds: string[];
        source: Source;
        kihoRules?: import("../kihos").KihoRules;
        spellRules?: StartingSpells;
        affinity: Ring | null;
        deficiency: Ring | null;
        affinityChoice: "ANY" | "CHUDA" | null;
        additionalReview: boolean;
        prerequisitesReview: boolean;
        skillChoices: SchoolStartingSkillChoice[];
        grants: { position: number; skillId: string; rank: number; emphasisId: string | null }[];
        requirements: { skillId: string; minRank: number; emphasisId: string | null }[];
        criteria: import("./skill-schemas").SchoolSkillRequirementCriterion[];
        equipment: { items: string[]; currency: Partial<Record<"koku" | "bu" | "zeni", number>> };
        techniques: { id: string; name: string; description: string; source: Source }[];
      });
  skills: SkillOption[];
  traits: TraitOption[];
  spells: SpellOption[];
  tattoos?: import("../tattoos").TattooOption[];
  kihos?: import("../kihos").KihoOption[];
  katas: KataOption[];
};
