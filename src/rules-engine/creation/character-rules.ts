import { planTattoos, startingTattoos } from "@/rules-engine/tattoos";
import { planKihos, startingKihoTraining } from "../kihos";
import { Attribute, Ring } from "@/generated/prisma/enums";
import { getSpellAffinityModifier, resolveSpellAffinity } from "../spell-rules";
import type {
  CreationCatalog,
  KataOption,
  OriginCatalog,
  SpellOption,
  TraitOption,
} from "./character-catalog";
import {
  defaultDisadvantageCreditLimit,
  defaultStartingXp,
  type CharacterDraft,
} from "./character-schema";
import {
  evaluateCatalogPrerequisites,
  evaluateKataAccess,
  evaluateStartingSpells,
  evaluateTraitChoices,
  evaluateTraitPrice,
  hasTraitPriceOptions,
  servantLimitIssue,
  type TraitPriceContext,
  startingSpellIssue,
  summarizeTraitExperience,
} from "./catalog-rules";
import {
  betrothalDiscount,
  hasTraitAgreement,
  needsTraitAgreement,
  traitEffectIssue,
  traitEffectsOf,
} from "./trait-effects";
import { evaluateOrigin } from "./origin-rules";
import {
  evaluateSchoolSkillRequirements,
  getSkillEmphasisLimit,
  getSkillInsightBonus,
  getSkillRankCost,
  matchesSkillFilter,
  skillEmphasisRule,
} from "./skill-rules";

type TraitSelection = CharacterDraft["traits"][number];

export const ringTraits = {
  AIR: ["REFLEXES", "AWARENESS"],
  EARTH: ["STAMINA", "WILLPOWER"],
  FIRE: ["AGILITY", "INTELLIGENCE"],
  WATER: ["STRENGTH", "PERCEPTION"],
} as const;

// Core p. 231. The Brotherhood starts with Void 3 before purchases.
export function startingAttributes(
  family: Attribute | null | undefined,
  school?: Pick<NonNullable<CreationCatalog["school"]>, "bonus" | "kihoRules"> | null,
) {
  const attributes = Object.fromEntries(Object.values(Attribute).map((a) => [a, 2])) as Record<
    Attribute,
    number
  >;
  if (school?.kihoRules) attributes.VOID = 3;
  for (const bonus of [family, school?.bonus]) if (bonus) attributes[bonus]++;
  return attributes;
}

export function getRings(attributes: Readonly<Record<Attribute, number>>) {
  return {
    AIR: Math.min(attributes.REFLEXES, attributes.AWARENESS),
    EARTH: Math.min(attributes.STAMINA, attributes.WILLPOWER),
    FIRE: Math.min(attributes.AGILITY, attributes.INTELLIGENCE),
    WATER: Math.min(attributes.STRENGTH, attributes.PERCEPTION),
    VOID: attributes.VOID,
  };
}

// Core Rulebook, pp. 99, 103–104, 162, 234.
export const roninEquipment = {
  items: [
    "Armure d’ashigaru ou armure légère",
    "Vêtements en lambeaux",
    "Daisho",
    "Paquetage de voyage",
  ],
  currency: {},
};

export function startingEquipmentFor(
  catalog: Pick<CreationCatalog, "school">,
  draft: CharacterDraft,
): NonNullable<CreationCatalog["school"]>["equipment"] {
  return draft.path === "RONIN_WITHOUT_SCHOOL"
    ? roninEquipment
    : (catalog.school?.equipment ?? { items: [], currency: {} });
}

export function getTrainingKey(draft: CharacterDraft) {
  return draft.path === "RONIN_WITHOUT_SCHOOL" ? "ronin-without-school" : draft.schoolId;
}

export function hasTrainingChoices(draft: CharacterDraft) {
  return (
    Object.values(draft.schoolSkills).some((values) => values.length > 0) ||
    Object.values(draft.spells).some(({ ring, slugs }) => ring || slugs.length) ||
    Boolean(draft.affinity) ||
    Object.values(draft.equipment).some(Boolean)
  );
}

export function equipmentOptions(item: string, profiles: CreationCatalog["equipmentProfiles"]) {
  const label = item.toLowerCase().replaceAll("'", "’");
  if (!/au choix| ou /.test(label)) return null;
  const alternatives = label.split(" ou ");
  const choices = [];
  for (const profile of profiles) {
    if (profile.slug === "unarmed") continue;
    const attacks = profile.rules?.attacks ?? [];
    const hasSkill = (skill: string) => attacks.some((a) => a.skillSlug === skill);
    const bow = attacks.some((a) => a.type === "BOW");
    const weapon = profile.category === "WEAPON";
    const arrows = bow && label.includes("20 flèches");
    if (
      alternatives.includes(profile.name.toLowerCase()) ||
      (weapon &&
        (label.includes("arme au choix") ||
          (label.includes("lance au choix") && hasSkill("spears")) ||
          (label.includes("arme lourde") && hasSkill("heavy-weapons")) ||
          (label.includes("arme d’hast") && hasSkill("polearms")) ||
          (label.startsWith("arc ") && bow) ||
          (alternatives.includes("couteau") && hasSkill("knives"))))
    ) {
      choices.push({
        profile,
        value: profile.name,
        label: profile.name + (arrows ? " + 20 flèches" : ""),
        items: arrows ? [profile.name, "20 flèches"] : [profile.name],
      });
    }
    if (label.includes("paire de couteaux") && hasSkill("knives")) {
      const pair = profile.name + " × 2";
      choices.push({ profile, value: pair, label: pair, items: [profile.name, profile.name] });
    }
  }
  return choices;
}

export function getSchoolSkillOptions(
  catalog: Pick<CreationCatalog, "school" | "skills">,
  position: number,
) {
  const school = catalog.school;
  const choice = school?.skillChoices.find((entry) => entry.position === position);
  if (choice?.kind === "FILTER")
    return catalog.skills.filter((skill) => matchesSkillFilter(skill, choice.filter));
  const skillId = school?.grants.find((row) => row.position === position)?.skillId;
  return catalog.skills.find(({ id }) => id === skillId)?.emphases ?? [];
}

function evaluateSkillGrants(catalog: CreationCatalog, draft: CharacterDraft, issues: string[]) {
  const ranks = new Map<string, number>();
  const emphases = new Map<string, Set<string>>();
  const groups = new Set<number>();
  const school = catalog.school;

  function grant(skillId: string, rank: number, emphasisId?: string | null) {
    ranks.set(skillId, Math.max(ranks.get(skillId) ?? 0, rank));
    if (emphasisId) {
      const current = emphases.get(skillId) ?? new Set<string>();
      current.add(emphasisId);
      emphases.set(skillId, current);
    }
  }

  for (const row of school?.grants ?? []) {
    if (
      school?.skillChoices.some(
        (entry) => entry.position === row.position && entry.kind === "MANUAL",
      )
    )
      continue;
    if (!catalog.skills.some(({ id }) => id === row.skillId)) {
      issues.push("Une compétence accordée par la formation manque au catalogue.");
      continue;
    }
    grant(row.skillId, row.rank, row.emphasisId);
  }
  for (const choice of school?.skillChoices ?? []) {
    groups.add(choice.position);
    const selected = draft.schoolSkills[choice.position] ?? [];
    const candidates = getSchoolSkillOptions(catalog, choice.position);
    if (choice.kind === "MANUAL") {
      issues.push(`Choix de formation à vérifier dans la source. ${choice.text}`);
    } else if (choice.kind === "FILTER") {
      if (
        selected.length !== choice.count ||
        new Set(selected).size !== selected.length ||
        selected.some((id) => !candidates.some((candidate) => candidate.id === id) || ranks.has(id))
      ) {
        issues.push(`Complétez le choix de compétences d’école n° ${choice.position + 1}.`);
      } else {
        for (const id of selected) grant(id, choice.rank);
      }
    } else {
      const row = school?.grants.find(({ position }) => position === choice.position);
      if (row && selected.length === 1 && candidates.some(({ id }) => selected.includes(id)))
        grant(row.skillId, row.rank, selected[0]);
      else issues.push(`Choisissez la spécialisation d’école n° ${choice.position + 1}.`);
    }
  }
  if (
    Object.entries(draft.schoolSkills).some(
      ([position, selections]) => selections.length && !groups.has(Number(position)),
    )
  )
    issues.push("Un choix de compétence appartient à une autre formation.");
  return { ranks, emphases };
}

export type StartingSpellCatalog = {
  school: Pick<
    NonNullable<CreationCatalog["school"]>,
    "spellRules" | "affinity" | "deficiency" | "affinityChoice" | "types"
  > | null;
  spells: CreationCatalog["spells"];
};
type StartingSpellDraft = Pick<CharacterDraft, "affinity" | "spells">;

function spellContext(
  catalog: StartingSpellCatalog,
  draft: StartingSpellDraft,
  traitSlugs: string[],
  honor: number | null,
) {
  const school = catalog.school;
  const affinity = school && resolveSpellAffinity(school, draft.affinity);
  return {
    deficientRing: affinity?.deficiency,
    selectedTraitSlugs: traitSlugs,
    schoolTypes: school?.types ?? [],
    honorRank: honor == null ? undefined : Math.floor(honor),
    effectiveRank: (spell: Pick<SpellOption, "tradition">, ring: Ring) =>
      affinity ? 1 + (getSpellAffinityModifier(affinity, ring, spell.tradition) ?? 0) : 0,
  };
}

export function spellRingsFor(
  catalog: StartingSpellCatalog,
  draft: StartingSpellDraft,
  position: number,
) {
  const entry = catalog.school?.spellRules?.entries[position];
  if (!entry || entry.kind === "SPELL" || entry.kind === "SOURCE_TEXT") return [];
  if (entry.kind === "ELEMENT_CHOICE") return [entry.ring];
  const entries = catalog.school?.spellRules?.entries ?? [];
  const previous = (entry.distinctFrom ?? []).map((key) => {
    const index = entries.findIndex((group) => group.kind === "ELEMENT_GROUP" && group.key === key);
    return draft.spells[index]?.ring;
  });
  const deficient = spellContext(catalog, draft, [], null).deficientRing;
  if (previous.some((value) => !value) || (entry.nonDeficient && deficient === undefined))
    return [];
  return Object.values(Ring).filter(
    (ring) => !previous.includes(ring) && !(entry.nonDeficient && ring === deficient),
  );
}

export function eligibleSpells(
  catalog: StartingSpellCatalog,
  draft: StartingSpellDraft,
  position: number,
  traitSlugs: string[],
  honor: number | null,
) {
  const rules = catalog.school?.spellRules;
  const entry = rules?.entries[position];
  if (!rules || !entry || entry.kind === "SPELL" || entry.kind === "SOURCE_TEXT") return [];
  const ring = entry.kind === "ELEMENT_CHOICE" ? entry.ring : draft.spells[position]?.ring;
  if (!ring || !spellRingsFor(catalog, draft, position).includes(ring)) return [];
  const tradition = entry.kind === "ELEMENT_CHOICE" ? "SHUGENJA" : entry.tradition;
  const context = spellContext(catalog, draft, traitSlugs, honor);
  const granted = new Set(evaluateStartingSpells(rules, catalog.spells, {}, context).granted);
  for (const [index, group] of Object.entries(draft.spells)) {
    if (Number(index) !== position) for (const slug of group.slugs) granted.add(slug);
  }
  return catalog.spells.filter(
    (spell) => !startingSpellIssue(spell, ring, tradition, granted, context),
  );
}

export function evaluateStartingSpellChoices(
  catalog: StartingSpellCatalog,
  draft: StartingSpellDraft,
  traitSlugs: string[],
  honor: number | null,
  allowPartial: boolean,
) {
  const school = catalog.school;
  const spellRules = school?.types.includes("SHUGENJA") ? school.spellRules : undefined;
  const issues: string[] = [];
  const spellChoices: Record<number, { spellSlug: string; ring: Ring }[]> = {};
  for (const [index, choice] of Object.entries(draft.spells)) {
    const entry = spellRules?.entries[Number(index)];
    if (entry?.kind !== "ELEMENT_CHOICE" && entry?.kind !== "ELEMENT_GROUP") {
      if (choice.slugs.length)
        issues.push("Retirez les sorts qui ne correspondent pas à cette formation.");
      continue;
    }
    if (entry.kind === "ELEMENT_CHOICE" && choice.ring && choice.ring !== entry.ring) {
      issues.push("L’élément du sort ne correspond pas à celui demandé par l’école.");
      continue;
    }
    const ring = entry.kind === "ELEMENT_CHOICE" ? entry.ring : choice.ring;
    if (ring) spellChoices[Number(index)] = choice.slugs.map((spellSlug) => ({ spellSlug, ring }));
    else if (choice.slugs.length) issues.push("Choisissez l’élément du groupe de sorts.");
  }
  const spells = spellRules
    ? evaluateStartingSpells(
        spellRules,
        catalog.spells,
        spellChoices,
        {
          ...spellContext(catalog, draft, traitSlugs, honor),
        },
        allowPartial,
      )
    : { granted: [], issues: [] };
  for (const issue of spells.issues) {
    const entry = spellRules?.entries[issue.entryIndex];
    issues.push(
      issue.code === "REVIEW" && entry?.kind === "SOURCE_TEXT"
        ? `Choix de sorts à vérifier dans la source. ${entry.text}`
        : `Complétez ou corrigez le groupe de sorts n° ${issue.entryIndex + 1}.`,
    );
  }
  return { issues, spells: catalog.spells.filter(({ slug }) => spells.granted.includes(slug)) };
}

export type StartingSpellAddition = { position: number; ring: Ring; slug: string };

export function addStartingSpellChoices(
  saved: CharacterDraft["spells"],
  additions: readonly StartingSpellAddition[],
) {
  const choices = { ...saved };
  for (const { position, ring, slug } of additions) {
    const group = choices[position];
    if (group?.ring && group.slugs.length && group.ring !== ring) return null;
    choices[position] = { ring, slugs: [...(group?.slugs ?? []), slug] };
  }
  return choices;
}

export function remainingStartingSpellChoices(
  rules: NonNullable<NonNullable<StartingSpellCatalog["school"]>["spellRules"]>,
  choices: CharacterDraft["spells"],
) {
  return rules.entries.reduce((remaining, entry, position) => {
    if (entry.kind !== "ELEMENT_CHOICE" && entry.kind !== "ELEMENT_GROUP") return remaining;
    return remaining + Math.max(0, entry.count - (choices[position]?.slugs.length ?? 0));
  }, 0);
}

export function eligibleKatasFor(
  katas: readonly KataOption[],
  access: Parameters<typeof evaluateKataAccess>[1],
  prerequisites: Parameters<typeof evaluateCatalogPrerequisites>[1],
) {
  return katas.filter(
    (kata) =>
      evaluateKataAccess(kata, access).status === "ELIGIBLE" &&
      evaluateCatalogPrerequisites(kata.prerequisites, prerequisites) === "ELIGIBLE",
  );
}

export function traitAvailability(
  trait: TraitOption,
  context: Parameters<typeof evaluateCatalogPrerequisites>[1],
  priceContext?: Omit<TraitPriceContext, "choices">,
) {
  if (
    trait.slug === "different-school" ||
    (priceContext && !hasTraitPriceOptions(trait.pricing, priceContext))
  )
    return "INELIGIBLE";
  if (
    trait.pricing?.requiresReview ||
    trait.pricing?.basis?.kind === "MANUAL" ||
    (trait.pricing?.basis?.kind === "STATUS_RANK" && trait.pricing.basis.target === "OTHER")
  )
    return "REVIEW";
  return evaluateCatalogPrerequisites(trait.prerequisites, context);
}

// Core Rulebook, pp. 104, 148.
export function getAttributeRankCost(
  attribute: Attribute,
  rank: number,
  traits: readonly { trait: { slug: string }; choices: TraitSelection["choices"] }[],
) {
  if (attribute === "VOID")
    return rank * 6 - (traits.some(({ trait }) => trait.slug === "enlightened") ? 2 : 0);
  const blessing = traits.some(
    ({ trait, choices }) =>
      trait.slug === "elemental-blessing" &&
      Object.entries(ringTraits).some(
        ([ring, pair]) => ring === choices.ring && pair.some((value) => value === attribute),
      ),
  );
  return rank * 4 - (blessing ? 1 : 0);
}

export function evaluateCreation(
  origins: OriginCatalog,
  catalog: CreationCatalog,
  draft: CharacterDraft,
  disadvantageCreditLimit = defaultDisadvantageCreditLimit,
  { startingXp = defaultStartingXp, deferSpells = false } = {},
) {
  const origin = evaluateOrigin(origins, draft);
  const issues = [...origin.issues];
  if (hasTrainingChoices(draft) && draft.trainingKey !== getTrainingKey(draft)) {
    issues.push("Les choix de formation enregistrés correspondent à une autre école.");
    draft = { ...draft, schoolSkills: {}, spells: {}, equipment: {}, affinity: "" };
  }
  const school = catalog.school;
  const isRonin = draft.path !== "STANDARD";
  if (!draft.name) issues.push("Renseignez le nom du personnage.");
  if (origin.agreementKey && draft.agreement !== origin.agreementKey)
    issues.push("Consignez l’accord du MJ pour cette formation historique.");
  if (school?.additionalReview || school?.prerequisitesReview)
    issues.push(
      `Certaines règles de ${school.name} restent à vérifier (${school.source.sourcebook}, p. ${school.source.page}).`,
    );
  if (
    school?.affinityChoice &&
    (!draft.affinity || (school.affinityChoice === "CHUDA" && draft.affinity === "VOID"))
  )
    issues.push("Choisissez l’élément demandé par l’école.");
  if (school?.types.includes("SHUGENJA") && !school.spellRules)
    issues.push("Le catalogue ne contient pas les sorts de départ de cette école.");
  if (school && !school.types.includes("SHUGENJA") && !school.techniques.length)
    issues.push("La technique initiale de cette formation manque au catalogue.");

  const { ranks: grantedRanks, emphases: grantedEmphases } = evaluateSkillGrants(
    catalog,
    draft,
    issues,
  );
  const startingHonor = draft.path === "RONIN_WITHOUT_SCHOOL" ? 3.5 : (school?.honor ?? null);
  if (startingHonor === null) issues.push("La valeur d’honneur initial manque au catalogue.");
  const traitsById = new Map(catalog.traits.map((trait) => [trait.id, trait]));
  const roninTrait = catalog.traits.find(({ slug }) => slug === "social-disadvantage");
  const automatic = [
    isRonin ? roninTrait : undefined,
    draft.schoolException === "DIFFERENT_SCHOOL"
      ? catalog.traits.find(({ slug }) => slug === "different-school")
      : undefined,
  ].filter((value) => value !== undefined);
  if (
    (isRonin && !roninTrait) ||
    (draft.schoolException === "DIFFERENT_SCHOOL" &&
      !automatic.some(({ slug }) => slug === "different-school"))
  )
    issues.push("Une option obligatoire manque au catalogue.");
  const selections: TraitSelection[] = [
    ...automatic.map(({ id }) => ({ traitId: id, choices: {} })),
    ...draft.traits,
  ];
  const declaredTraits = selections.flatMap(({ traitId, choices }) => {
    const trait = traitsById.get(traitId);
    return trait ? [{ trait, choices }] : [];
  });
  const declaredEffects = traitEffectsOf(
    declaredTraits.filter(
      ({ trait }, index, all) => all.findIndex((entry) => entry.trait.id === trait.id) === index,
    ),
  );
  const declaredSlugs = selections.flatMap(({ traitId }) => traitsById.get(traitId)?.slug ?? []);
  const honor =
    startingHonor === null
      ? null
      : Math.min(10, startingHonor + Number(declaredSlugs.includes("virtuous")));
  const schoolTypes = school?.types ?? [];
  const status =
    (declaredSlugs.includes("social-disadvantage") ? 0 : 1) + declaredEffects.statusDelta;
  const traitContext = {
    selectedTraitSlugs: declaredSlugs,
    affiliationSlugs: origin.affiliation ? [origin.affiliation.slug] : [],
    schoolTypes,
    honorRank: honor == null ? undefined : Math.floor(honor),
  };
  const traitPriceContext = {
    affiliationSlugs: origin.affiliation ? [origin.affiliation.slug] : [],
    familyProfileSlug: origin.family?.slug,
    schoolTypes,
    statusRank: Math.floor(status),
  };
  const skillSlugs = catalog.skills.map(({ slug }) => slug);
  const skillGroups = Object.fromEntries(catalog.skills.map(({ slug, group }) => [slug, group]));
  const schoolSkillSlugs = catalog.skills
    .filter(({ id }) => grantedRanks.has(id))
    .map(({ slug }) => slug);
  const pricedTraits: {
    trait: TraitOption;
    choices: TraitSelection["choices"];
    points: number;
    selectionIndex: number;
    acquisitionNote?: string;
  }[] = [];
  for (const [index, selection] of selections.entries()) {
    const { traitId, choices, agreement } = selection;
    const trait = traitsById.get(traitId);
    const previousChoices = pricedTraits
      .filter((price) => price.trait.id === traitId)
      .map((price) => price.choices);
    if (
      !trait ||
      (trait.slug === "different-school" && draft.schoolException !== "DIFFERENT_SCHOOL") ||
      (trait.slug !== "different-school" &&
        traitAvailability(trait, traitContext, traitPriceContext) !== "ELIGIBLE")
    ) {
      const reference = trait ? ` (${trait.source.sourcebook}, p. ${trait.source.page})` : "";
      issues.push(
        `${trait?.name ?? "Option inconnue"} est indisponible pour ce personnage${reference}.`,
      );
      continue;
    }
    if (trait.slug === "servant") {
      const issue = servantLimitIssue(Math.floor(status), previousChoices.length);
      if (issue) {
        issues.push(issue);
        continue;
      }
    }
    if (needsTraitAgreement(trait, choices) && !hasTraitAgreement(selection)) {
      issues.push(`Confirmez l’accord du MJ et consignez sa décision pour ${trait.name}.`);
      continue;
    }
    const effectIssue = traitEffectIssue({ trait, choices }, declaredTraits);
    if (effectIssue) {
      issues.push(`${trait.name} · ${effectIssue}`);
      continue;
    }
    const choiceStatus = evaluateTraitChoices(trait.choices, choices, {
      previousChoices,
      deficientRing: spellContext(catalog, draft, [], honor).deficientRing ?? null,
      affiliationSlugs: origins.affiliations.map(({ slug }) => slug),
      skillSlugs,
      skillGroups,
      schoolSkillSlugs,
    });
    const price = evaluateTraitPrice(trait, {
      ...traitPriceContext,
      choices,
      additionalDiscount: betrothalDiscount(trait.slug, choices, declaredEffects.betrothed),
    });
    if (choiceStatus !== "ELIGIBLE" || price.status !== "PRICED") {
      const reference = `(${trait.source.sourcebook}, p. ${trait.source.page})`;
      issues.push(
        choiceStatus === "REVIEW" || price.status === "REVIEW"
          ? `Les conditions ou le coût de ${trait.name} restent à vérifier ${reference}.`
          : `Vérifiez les paramètres et les éventuels doublons pour ${trait.name} ${reference}.`,
      );
      continue;
    }
    pricedTraits.push({
      trait,
      choices,
      points: price.points,
      selectionIndex: index - automatic.length,
      acquisitionNote: agreement && hasTraitAgreement(selection) ? agreement.note : undefined,
    });
  }
  const traitSlugs = pricedTraits.map(({ trait }) => trait.slug);
  // Core Rulebook pp. 148, 160. Infamous replaces the full starting Glory.
  const startingGlory = 1 + Number(traitSlugs.includes("fame"));
  const infamous = traitSlugs.includes("infamous");
  const effects = traitEffectsOf(pricedTraits);
  for (const slug of effects.freeSkills) {
    const skill = catalog.skills.find((row) => row.slug === slug);
    if (skill) grantedRanks.set(skill.id, Math.min(10, (grantedRanks.get(skill.id) ?? 0) + 1));
    else issues.push(`La compétence accordée (${slug}) manque au catalogue.`);
  }
  const ranks = new Map(grantedRanks);
  const skillPurchases: { skillId: string; fromRank: number; toRank: number; cost: number }[] = [];
  for (const { skillId, rank } of draft.skills) {
    const from = grantedRanks.get(skillId) ?? 0;
    const skill = catalog.skills.find(({ id }) => id === skillId);
    if (!skill || rank <= from || (ranks.get(skillId) ?? 0) > from) {
      issues.push("Corrigez les achats de compétences incompatibles ou en double.");
      continue;
    }
    ranks.set(skillId, rank);
    for (let toRank = from + 1; toRank <= rank; toRank++) {
      skillPurchases.push({
        skillId,
        fromRank: toRank - 1,
        toRank,
        cost: getSkillRankCost(skill, toRank, traitSlugs.includes("obtuse")),
      });
    }
  }
  const emphases = new Map([...grantedEmphases].map(([id, values]) => [id, new Set(values)]));
  const emphasisPurchases: { skillId: string; emphasisId: string; cost: number }[] = [];
  for (const selected of draft.emphases) {
    const skill = catalog.skills.find(({ id }) => id === selected.skillId);
    const current = emphases.get(selected.skillId) ?? new Set<string>();
    const rank = ranks.get(selected.skillId) ?? 0;
    if (
      !skill?.emphases.some(({ id }) => id === selected.emphasisId) ||
      current.has(selected.emphasisId) ||
      current.size >= getSkillEmphasisLimit(rank)
    ) {
      issues.push("Corrigez les achats de spécialisations incompatibles ou en double.");
      continue;
    }
    current.add(selected.emphasisId);
    emphases.set(selected.skillId, current);
    emphasisPurchases.push({ ...selected, cost: skillEmphasisRule.experienceCost });
  }
  const acquired = catalog.skills.flatMap((skill) => {
    const rank = ranks.get(skill.id);
    return rank ? [{ skill, rank, emphasisIds: [...(emphases.get(skill.id) ?? [])] }] : [];
  });
  if (school && !evaluateSchoolSkillRequirements(school.requirements, school.criteria, acquired))
    issues.push("Les prérequis de compétences de la formation ne sont pas remplis.");

  const traitExperience = summarizeTraitExperience(
    pricedTraits.map(({ trait, points }) => ({ kind: trait.kind, points })),
    disadvantageCreditLimit,
  );
  const attributes = startingAttributes(origin.family?.bonus, school);
  const attributePurchases: {
    attribute: Attribute;
    fromRank: number;
    toRank: number;
    cost: number;
  }[] = [];
  for (const attribute of Object.values(Attribute)) {
    const baseRank = attributes[attribute];
    const target = draft.attributes[attribute];
    if (target === undefined || target === baseRank) continue;
    if (target < baseRank) {
      issues.push(`Un achat de trait est inférieur au rang accordé (${attribute}).`);
      continue;
    }
    for (let rank = baseRank + 1; rank <= target; rank++) {
      attributePurchases.push({
        attribute,
        fromRank: rank - 1,
        toRank: rank,
        cost: getAttributeRankCost(attribute, rank, pricedTraits),
      });
    }
    attributes[attribute] = target;
  }
  const rings = getRings(attributes);
  const tattoos = planTattoos(startingTattoos(school?.id, catalog.tattoos), 1, draft.tattoos);
  if (tattoos.error) issues.push(tattoos.error);
  const kihos = planKihos(
    startingKihoTraining(school, catalog.kihos, draft.allowOptionalKihos, effects.kihoRate),
    rings,
    1,
    draft.kihos,
  );
  if (kihos.error) issues.push(kihos.error);
  const kataContext = school
    ? {
        schoolId: school.id,
        schoolTypes: school.types,
        schoolClanId: school.affiliationIds.length === 1 ? school.affiliationIds[0] : undefined,
        rings,
      }
    : null;
  const eligibleKatas = kataContext
    ? eligibleKatasFor(catalog.katas, kataContext, {
        ...traitContext,
        selectedTraitSlugs: traitSlugs,
      })
    : [];
  const katas = eligibleKatas.filter(({ id }) => draft.katas.includes(id));
  if (katas.length !== draft.katas.length)
    issues.push("Retirez les katas incompatibles ou en double.");

  const spells = evaluateStartingSpellChoices(catalog, draft, traitSlugs, honor, deferSpells);
  issues.push(...spells.issues);

  const equipment = startingEquipmentFor(catalog, draft);
  const items = equipment.items.flatMap((item, index) => {
    const options = equipmentOptions(item, catalog.equipmentProfiles);
    if (!options) return [item];
    const choice = options.find(
      (o) => o.value.toLowerCase() === draft.equipment[index]?.toLowerCase(),
    );
    if (choice) return choice.items;
    issues.push(`Choisissez l’équipement demandé. ${item}.`);
    return [];
  });
  const initialBudget =
    startingXp +
    (draft.path === "RONIN_WITHOUT_SCHOOL" ? 25 : draft.path === "RONIN_PATH" ? 10 : 0);
  const spent =
    traitExperience.spent +
    kihos.cost +
    katas.reduce((sum, kata) => sum + kata.masteryLevel, 0) +
    [...attributePurchases, ...skillPurchases, ...emphasisPurchases].reduce(
      (sum, purchase) => sum + purchase.cost,
      0,
    );
  const remaining = initialBudget + traitExperience.awarded - spent;
  if (remaining < 0)
    issues.push(
      `Le budget d’expérience est dépassé de ${-remaining} point${remaining === -1 ? "" : "s"}.`,
    );
  const insight =
    Object.values(rings).reduce((sum, rank) => sum + rank * 10, 0) +
    acquired.reduce((sum, { rank }) => sum + rank, 0) +
    getSkillInsightBonus(acquired.map(({ rank, skill }) => ({ rank, masteries: skill.masteries })));
  const insightRank = insight < 150 ? 1 : Math.floor((insight - 150) / 25) + 2;
  const wealth = pricedTraits.find(({ trait }) => trait.slug === "wealthy")?.choices.rank;
  const currency = { ...equipment.currency };
  if (typeof wealth === "number") currency.koku = (currency.koku ?? 0) + wealth * 2;
  return {
    issues: [...new Set(issues)],
    origin,
    attributes,
    rings,
    acquired,
    grantedRanks,
    grantedEmphases,
    attributePurchases,
    skillPurchases,
    emphasisPurchases,
    traitSlugs,
    traitContext,
    traitPriceContext,
    pricedTraits,
    spells: spells.spells,
    katas,
    eligibleKatas,
    tattoos,
    kihos,
    honor,
    status: (traitSlugs.includes("social-disadvantage") ? 0 : 1) + effects.statusDelta,
    glory: infamous ? 0 : startingGlory,
    infamy: infamous ? startingGlory : 0,
    taint: traitSlugs.includes("shadowlands-taint") ? 0.5 : 0, // Core Rulebook p. 162
    initialBudget,
    spent,
    remaining,
    advantageSpent: traitExperience.spent,
    disadvantageValue: traitExperience.disadvantageValue,
    disadvantageCredit: traitExperience.awarded,
    disadvantageCreditLimit,
    insight,
    insightRank,
    items: [...items, ...effects.equipment],
    currency,
    schoolSkillSlugs,
    betrothed: effects.betrothed,
  };
}
