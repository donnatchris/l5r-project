import {
  Attribute,
  CharacterTraitKind,
  KataSchoolAccess,
  Ring,
  SchoolType,
  type SkillGroup,
  SpellTradition,
} from "../../generated/prisma/enums";
import type {
  CatalogPrerequisites,
  StartingSpells,
  TraitChoices,
  TraitPricing,
} from "./catalog-schemas";

import { defaultDisadvantageCreditLimit } from "./character-schema";

type Eligibility = "ELIGIBLE" | "INELIGIBLE" | "REVIEW";

export function evaluateCatalogPrerequisites(
  requirements: CatalogPrerequisites | undefined,
  context: {
    selectedTraitSlugs: readonly string[];
    honorRank?: number;
    schoolTypes?: readonly SchoolType[];
    affiliationSlugs?: readonly string[];
    phase?: "CREATION" | "CAMPAIGN";
  },
): Eligibility {
  if (!requirements) return "ELIGIBLE";
  if (requirements.campaignOnly && context.phase !== "CAMPAIGN") return "INELIGIBLE";
  if (
    requirements.excludesMonasticBrotherhood &&
    context.schoolTypes?.includes("MONK") &&
    context.affiliationSlugs?.includes("brotherhood-of-shinsei")
  )
    return "INELIGIBLE";
  const { excludesTraitSlugs, requiresTraitSlugs, requiresSchoolTypes, minHonorRank, manual } =
    requirements;
  if (excludesTraitSlugs?.some((slug) => context.selectedTraitSlugs.includes(slug)))
    return "INELIGIBLE";
  if (requiresTraitSlugs?.some((slug) => !context.selectedTraitSlugs.includes(slug)))
    return "INELIGIBLE";
  if (
    requiresSchoolTypes &&
    context.schoolTypes &&
    !requiresSchoolTypes.some((type) => context.schoolTypes?.includes(type))
  )
    return "INELIGIBLE";
  if (
    minHonorRank !== undefined &&
    context.honorRank !== undefined &&
    context.honorRank < minHonorRank
  )
    return "INELIGIBLE";
  if (
    manual ||
    (requiresSchoolTypes && !context.schoolTypes) ||
    (minHonorRank !== undefined && context.honorRank === undefined)
  )
    return "REVIEW";
  return "ELIGIBLE";
}

// Livre de base, p. 259–260. Le surcoût d’accès par le clan porte sur l’anneau.
export function kataRequiredRingRank(
  kata: {
    masteryLevel: number;
    schoolAccess: KataSchoolAccess;
    listedSchoolIds: readonly string[];
  },
  schoolId: string,
) {
  const direct =
    kata.schoolAccess === KataSchoolAccess.ANY_BUSHI || kata.listedSchoolIds.includes(schoolId);
  return direct ? kata.masteryLevel : kata.masteryLevel + 1;
}

export function evaluateKataAccess(
  kata: {
    ring: Ring;
    masteryLevel: number;
    schoolAccess: KataSchoolAccess;
    listedSchoolIds: readonly string[];
    listedClanIds?: readonly string[];
  },
  character: {
    schoolId: string;
    schoolTypes: readonly SchoolType[];
    schoolClanId?: string;
    rings: Readonly<Record<Ring, number>>;
  },
): { status: Eligibility; cost: number } {
  const cost = kata.masteryLevel;
  const ringRank = character.rings[kata.ring];

  const required = kataRequiredRingRank(kata, character.schoolId);
  if (!character.schoolTypes.includes(SchoolType.BUSHI) || ringRank < required)
    return { status: "INELIGIBLE", cost };
  if (required === kata.masteryLevel) return { status: "ELIGIBLE", cost };
  if (!character.schoolClanId || !kata.listedClanIds) return { status: "REVIEW", cost };

  return {
    status: kata.listedClanIds.includes(character.schoolClanId) ? "ELIGIBLE" : "INELIGIBLE",
    cost,
  };
}

type PriceSelections = Readonly<Record<string, string | number>>;

export function evaluateTraitChoices(
  definitions: TraitChoices | undefined,
  choices: PriceSelections,
  context: {
    deficientRing?: Ring | null;
    skillSlugs?: readonly string[];
    skillGroups?: Readonly<Record<string, SkillGroup | null>>;
    schoolSkillSlugs?: readonly string[];
    affiliationSlugs?: readonly string[];
    previousChoices?: readonly PriceSelections[];
  },
): Eligibility {
  if (
    context.previousChoices?.length &&
    !definitions?.some((choice) => "repeatableByValue" in choice && choice.repeatableByValue)
  )
    return "INELIGIBLE";

  let review = false;
  for (const definition of definitions ?? []) {
    if (
      "when" in definition &&
      definition.when &&
      choices[definition.when.key] !== definition.when.value
    )
      continue;
    const value = choices[definition.key];
    if (typeof value !== "string" || !value.trim()) return "INELIGIBLE";
    switch (definition.kind) {
      case "OPTIONS":
        if (!definition.options.some(({ key }) => key === value)) return "INELIGIBLE";
        break;
      case "RING":
        if (!(definition.rings ?? Object.values(Ring)).some((ring) => ring === value))
          return "INELIGIBLE";
        if (definition.nonDeficient && context.deficientRing === value) return "INELIGIBLE";
        if (definition.nonDeficient && context.deficientRing === undefined) review = true;
        break;
      case "ATTRIBUTE":
        if (
          value === Attribute.VOID ||
          !Object.values(Attribute).some((attribute) => attribute === value)
        )
          return "INELIGIBLE";
        break;
      case "SKILL":
        if (context.skillSlugs && !context.skillSlugs.includes(value)) return "INELIGIBLE";
        if (
          definition.skillGroup &&
          context.skillGroups &&
          context.skillGroups[value] !== definition.skillGroup
        )
          return "INELIGIBLE";
        if (
          definition.schoolSkill &&
          context.schoolSkillSlugs &&
          !context.schoolSkillSlugs.includes(value)
        )
          return "INELIGIBLE";
        if (
          !context.skillSlugs ||
          (definition.skillGroup && !context.skillGroups) ||
          (definition.schoolSkill && !context.schoolSkillSlugs)
        )
          review = true;
        break;
      case "AFFILIATION":
        if (context.affiliationSlugs && !context.affiliationSlugs.includes(value))
          return "INELIGIBLE";
        if (!context.affiliationSlugs) review = true;
        break;
      case "TEXT":
        if (
          definition.repeatableByValue &&
          context.previousChoices?.some((previous) => {
            const previousValue = previous[definition.key];
            return (
              typeof previousValue === "string" &&
              previousValue.trim().toLowerCase() === value.trim().toLowerCase()
            );
          })
        )
          return "INELIGIBLE";
        break;
    }
  }
  return review ? "REVIEW" : "ELIGIBLE";
}

export type TraitPriceContext = {
  choices: PriceSelections;
  affiliationSlugs: readonly string[];
  schoolTypes: readonly SchoolType[];
  familyProfileSlug?: string;
  statusRank?: number;
  targetStatusRank?: number;
  additionalDiscount?: number;
};

type PriceResult = { status: "PRICED"; points: number } | { status: "INVALID" | "REVIEW" };

type PriceBasis = NonNullable<TraitPricing["basis"]>;
type PriceOption = Extract<PriceBasis, { kind: "SUM" }>["parameters"][number]["options"][number];

export function isTraitPriceOptionAvailable(
  option: PriceOption,
  context: Pick<TraitPriceContext, "affiliationSlugs" | "familyProfileSlug">,
) {
  return (
    (!option.affiliationSlugs ||
      option.affiliationSlugs.some((slug) => context.affiliationSlugs.includes(slug))) &&
    (!option.familyProfileSlugs ||
      (context.familyProfileSlug !== undefined &&
        option.familyProfileSlugs.includes(context.familyProfileSlug)))
  );
}

export function hasTraitPriceOptions(
  pricing: TraitPricing | undefined,
  context: Pick<TraitPriceContext, "affiliationSlugs" | "familyProfileSlug">,
) {
  const basis = pricing?.basis;
  return (
    basis?.kind !== "SUM" ||
    basis.parameters.every(({ options }) =>
      options.some((option) => isTraitPriceOptionAvailable(option, context)),
    )
  );
}

// Servant, Core Rulebook p. 153. An unknown Status requires a ruling.
export function servantLimitIssue(statusRank: number | undefined, ownedCount: number) {
  if (statusRank === undefined) return "Le rang de Statut est requis pour engager un serviteur.";
  if (ownedCount >= 2 * statusRank)
    return `Le nombre de serviteurs est limité à deux fois le rang de Statut (${2 * statusRank}).`;
}

function priceBasis(basis: PriceBasis, context: TraitPriceContext): PriceResult {
  switch (basis.kind) {
    case "SUM": {
      let total = 0;
      for (const { key, options } of basis.parameters) {
        const option = options.find(({ key: value }) => value === context.choices[key]);
        if (!option || !isTraitPriceOptionAvailable(option, context)) return { status: "INVALID" };
        total += option.points;
      }
      return { status: "PRICED", points: total };
    }
    case "RANGE": {
      const value = context.choices[basis.key];
      if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < basis.min ||
        value > basis.max
      ) {
        return { status: "INVALID" };
      }
      return { status: "PRICED", points: value };
    }
    case "PER_RANK": {
      const value = context.choices[basis.key];
      if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < 1 ||
        (basis.maxRank !== undefined && value > basis.maxRank)
      ) {
        return { status: "INVALID" };
      }
      return { status: "PRICED", points: value * basis.points };
    }
    case "STATUS_RANK": {
      const value = basis.target === "SELF" ? context.statusRank : context.targetStatusRank;
      if (value === undefined || !Number.isInteger(value) || value < 0) return { status: "REVIEW" };
      return { status: "PRICED", points: value };
    }
    case "MANUAL":
      return { status: "REVIEW" };
  }
}

export function evaluateTraitPrice(
  trait: { basePoints?: number | null; pricing?: TraitPricing | null },
  context: TraitPriceContext,
): PriceResult {
  const pricing = trait.pricing;
  if (pricing?.requiresReview) return { status: "REVIEW" };
  const base = pricing?.basis
    ? priceBasis(pricing.basis, context)
    : trait.basePoints == null
      ? { status: "REVIEW" as const }
      : { status: "PRICED" as const, points: trait.basePoints };
  if (base.status !== "PRICED") return base;

  const share = pricing?.share && (context.choices[pricing.share.key] ?? base.points);
  if (
    share !== undefined &&
    (typeof share !== "number" || !Number.isSafeInteger(share) || share < 1 || share > base.points)
  )
    return { status: "INVALID" };
  const basePoints = share ?? base.points;
  const modifiers = (pricing?.modifiers ?? []).filter(({ when }) => {
    const matchesCharacter =
      (!when.affiliationSlugs && !when.schoolTypes) ||
      when.affiliationSlugs?.some((slug) => context.affiliationSlugs.includes(slug)) ||
      when.schoolTypes?.some((type) => context.schoolTypes.includes(type));
    return (
      matchesCharacter && (!when.option || context.choices[when.option.key] === when.option.value)
    );
  });

  // Two independently applicable prices require a ruling unless both give the same total.
  const totals = new Set(
    modifiers.map((modifier) =>
      modifier.kind === "SET"
        ? modifier.points
        : Math.max(modifier.minPoints ?? -Infinity, basePoints + modifier.delta),
    ),
  );
  if (totals.size > 1) return { status: "REVIEW" };
  const points = totals.values().next().value ?? basePoints;
  const extra = pricing?.extra;
  const quantity = extra ? (context.choices[extra.key] ?? 0) : 0;
  if (typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity < 0)
    return { status: "INVALID" };
  const surcharge = pricing?.adjudicatedExtra
    ? (context.choices[pricing.adjudicatedExtra.key] ?? 0)
    : 0;
  if (typeof surcharge !== "number" || !Number.isSafeInteger(surcharge) || surcharge < 0)
    return { status: "INVALID" };
  const total = points + quantity * (extra?.points ?? 0) + surcharge;
  // Core, p. 149: discounts stack and cannot lower the advantage below one point.
  const discount = context.additionalDiscount ?? 0;
  return total < 0 && !discount
    ? { status: "REVIEW" }
    : { status: "PRICED", points: discount ? Math.max(1, total - discount) : total };
}

export function summarizeTraitExperience(
  pricedTraits: readonly { kind: CharacterTraitKind; points: number }[],
  disadvantageCreditLimit = defaultDisadvantageCreditLimit,
) {
  let spent = 0;
  let disadvantageValue = 0;
  for (const trait of pricedTraits) {
    if (trait.kind === CharacterTraitKind.ADVANTAGE) spent += trait.points;
    else disadvantageValue += trait.points;
  }
  // Core Rulebook, p. 156: keep the disadvantages above the credit limit.
  return {
    spent,
    disadvantageValue,
    awarded: Math.min(disadvantageValue, disadvantageCreditLimit),
  };
}

type CatalogSpell = {
  slug: string;
  name: string;
  rings: readonly Ring[];
  tradition: SpellTradition;
  masteryLevel: number;
  prerequisites?: CatalogPrerequisites;
};

// Names used by the original French seed before grants carried slugs.
const legacySpellSlugs = new Map([
  ["Sensation", "sense"],
  ["Communion", "commune"],
  ["Invocation", "summon"],
]);

type SpellSelection = { spellSlug: string; ring: Ring };
type SpellChoiceIssue = {
  entryIndex: number;
  code:
    | "MISSING_SPELL"
    | "MISSING_GROUP"
    | "CHOICE_COUNT"
    | "DUPLICATE_SPELL"
    | "RING"
    | "TRADITION"
    | "MASTERY"
    | "PREREQUISITE"
    | "REVIEW";
};

type SpellContext = Parameters<typeof evaluateCatalogPrerequisites>[1] & {
  effectiveRank: (spell: CatalogSpell, ring: Ring) => number;
  deficientRing?: Ring | null;
};

export function startingSpellIssue(
  spell: CatalogSpell | undefined,
  ring: Ring,
  tradition: SpellTradition | undefined,
  granted: ReadonlySet<string>,
  context: SpellContext,
): SpellChoiceIssue["code"] | undefined {
  if (!spell) return "MISSING_SPELL";
  if (granted.has(spell.slug)) return "DUPLICATE_SPELL";
  if (!spell.rings.includes(ring)) return "RING";
  if (tradition && spell.tradition !== tradition) return "TRADITION";
  const prerequisite = evaluateCatalogPrerequisites(spell.prerequisites, context);
  if (prerequisite === "REVIEW") return "REVIEW";
  if (prerequisite === "INELIGIBLE") return "PREREQUISITE";
  if (spell.masteryLevel > context.effectiveRank(spell, ring)) return "MASTERY";
}

export function evaluateStartingSpells(
  startingSpells: StartingSpells,
  catalog: readonly CatalogSpell[],
  choices: Readonly<Partial<Record<number, readonly SpellSelection[]>>>,
  context: SpellContext,
  allowPartial = false,
): { granted: string[]; issues: SpellChoiceIssue[] } {
  const bySlug = new Map(catalog.map((spell) => [spell.slug, spell]));
  const granted = new Set<string>();
  const issues: SpellChoiceIssue[] = [];
  const groupRings = new Map<string, Ring>();

  for (const [entryIndex, entry] of startingSpells.entries.entries()) {
    if (entry.kind !== "SPELL") continue;
    const slug = entry.spellSlug ?? legacySpellSlugs.get(entry.name);
    const spell = slug ? bySlug.get(slug) : catalog.find(({ name }) => name === entry.name);
    if (!spell) issues.push({ entryIndex, code: "MISSING_SPELL" });
    else granted.add(spell.slug);
  }

  for (const [entryIndex, entry] of startingSpells.entries.entries()) {
    if (entry.kind === "SPELL") continue;
    if (entry.kind === "SOURCE_TEXT") {
      issues.push({ entryIndex, code: "REVIEW" });
      continue;
    }
    const selected = choices[entryIndex] ?? [];
    if (allowPartial && selected.length === 0) continue;
    if (selected.length > entry.count || (!allowPartial && selected.length !== entry.count)) {
      issues.push({ entryIndex, code: "CHOICE_COUNT" });
      continue;
    }

    const ring = entry.kind === "ELEMENT_CHOICE" ? entry.ring : selected[0]?.ring;
    if (!ring || selected.some((choice) => choice.ring !== ring)) {
      issues.push({ entryIndex, code: "RING" });
      continue;
    }
    const tradition = entry.kind === "ELEMENT_CHOICE" ? SpellTradition.SHUGENJA : entry.tradition;

    if (entry.kind === "ELEMENT_GROUP") {
      if (entry.distinctFrom?.some((key) => !groupRings.has(key))) {
        issues.push({ entryIndex, code: "MISSING_GROUP" });
        continue;
      }
      if (
        entry.distinctFrom?.some((key) => groupRings.get(key) === ring) ||
        (entry.nonDeficient && context.deficientRing === ring)
      ) {
        issues.push({ entryIndex, code: "RING" });
        continue;
      }
      if (entry.nonDeficient && context.deficientRing === undefined) {
        issues.push({ entryIndex, code: "REVIEW" });
        continue;
      }
      groupRings.set(entry.key, ring);
    }
    for (const { spellSlug } of selected) {
      const code = startingSpellIssue(bySlug.get(spellSlug), ring, tradition, granted, context);
      if (code) issues.push({ entryIndex, code });
      else granted.add(spellSlug);
    }
  }
  return { granted: [...granted], issues };
}
