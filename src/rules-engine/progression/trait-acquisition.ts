import { z } from "zod";

import type { CharacterTraitSubtype } from "@/generated/prisma/enums";
import type { TraitOption } from "../creation/character-catalog";
import {
  evaluateCatalogPrerequisites,
  evaluateTraitChoices,
  evaluateTraitPrice,
  servantLimitIssue,
} from "../creation/catalog-rules";
import {
  betrothalDiscount,
  needsTraitAgreement,
  traitEffectIssue,
  traitEffectsOf,
} from "../creation/trait-effects";
import { traitValuesSchema } from "../creation/character-schema";

export const traitAcquisitionSchema = z.strictObject({
  traitId: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/),
  choices: traitValuesSchema,
  mode: z.enum(["PURCHASE", "GRANT"]),
  gmApproved: z.boolean(),
  note: z.string().trim().max(1000),
  schoolId: z
    .string()
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/)
    .optional(),
});

export type TraitAcquisition = z.infer<typeof traitAcquisitionSchema>;
export type CampaignTrait = TraitOption & { subtype: CharacterTraitSubtype };

// Core Rulebook, p. 146. The table records the circumstances and the GM's judgment.
export const acquisitionConditions = {
  PHYSICAL: "Décrivez les circonstances exceptionnelles qui justifient ce changement physique.",
  MENTAL: "Consignez l’accord du MJ pour cette acquisition.",
  SOCIAL: "Décrivez l’évolution du personnage qui justifie cette relation ou ce changement social.",
  MATERIAL: "Indiquez comment le personnage a obtenu cette possession.",
  SPIRITUAL: "Décrivez les circonstances surnaturelles qui justifient cette acquisition.",
  VARIES: "Précisez la variante et les circonstances approuvées par le MJ.",
} satisfies Record<CharacterTraitSubtype, string>;

type AcquisitionContext = Omit<
  Parameters<typeof evaluateCatalogPrerequisites>[1],
  "selectedTraitSlugs"
> &
  Omit<Parameters<typeof evaluateTraitPrice>[1], "choices" | "schoolTypes"> &
  Omit<Parameters<typeof evaluateTraitChoices>[2], "previousChoices" | "affiliationSlugs"> & {
    choiceAffiliationSlugs: readonly string[];
    ownedTraits: (Pick<TraitOption, "id" | "slug" | "prerequisites" | "effects"> & {
      choices: TraitAcquisition["choices"];
    })[];
    availableXp: number;
  };

export function evaluateTraitAcquisition(
  trait: CampaignTrait,
  acquisition: TraitAcquisition,
  context: AcquisitionContext,
) {
  const issues: string[] = [];
  if (trait.slug === "different-school")
    issues.push("École différente relève du choix de formation initiale.");
  const reference = `(${trait.source.sourcebook}, p. ${trait.source.page})`;
  const selectedTraitSlugs = context.ownedTraits.map(({ slug }) => slug);
  const prerequisite = evaluateCatalogPrerequisites(trait.prerequisites, {
    ...context,
    selectedTraitSlugs,
    phase: "CAMPAIGN",
  });
  const conflicts = context.ownedTraits.some(({ prerequisites }) =>
    prerequisites?.excludesTraitSlugs?.includes(trait.slug),
  );
  if (prerequisite === "INELIGIBLE" || conflicts)
    issues.push(
      `${trait.name} est incompatible ou ses prérequis ne sont pas remplis ${reference}.`,
    );

  const previousChoices = context.ownedTraits
    .filter(({ id }) => id === trait.id)
    .map(({ choices }) => choices);
  if (trait.slug === "servant") {
    const issue = servantLimitIssue(context.statusRank, previousChoices.length);
    if (issue) issues.push(issue);
  }
  const choiceStatus = evaluateTraitChoices(trait.choices, acquisition.choices, {
    deficientRing: context.deficientRing,
    skillSlugs: context.skillSlugs,
    skillGroups: context.skillGroups,
    schoolSkillSlugs: context.schoolSkillSlugs,
    affiliationSlugs: context.choiceAffiliationSlugs,
    previousChoices,
  });
  if (choiceStatus === "INELIGIBLE")
    issues.push(`Vérifiez les paramètres et les éventuels doublons pour ${trait.name}.`);

  const effects = traitEffectsOf([{ trait, choices: acquisition.choices }]);
  const conditionalIssue = traitEffectIssue(
    { trait, choices: acquisition.choices },
    context.ownedTraits.map((owned) => ({ trait: owned, choices: owned.choices })),
  );
  if (conditionalIssue) issues.push(conditionalIssue);
  if (
    trait.prerequisites?.campaignOnly &&
    (acquisition.mode !== "PURCHASE" || !acquisition.schoolId)
  )
    issues.push("Choisissez la nouvelle école et réglez l’achat avec des XP.");
  if (!acquisition.gmApproved)
    issues.push("Confirmez l’accord du MJ et les conditions propres à cette option.");
  if (
    !acquisition.note &&
    (trait.subtype !== "MENTAL" ||
      prerequisite === "REVIEW" ||
      choiceStatus === "REVIEW" ||
      needsTraitAgreement(trait, acquisition.choices))
  )
    issues.push(
      trait.subtype === "MENTAL"
        ? `Consignez la décision du MJ sur les conditions de ${trait.name} ${reference}.`
        : acquisitionConditions[trait.subtype],
    );

  const { betrothed } = traitEffectsOf(
    context.ownedTraits.map((owned) => ({ trait: owned, choices: owned.choices })),
  );
  const price = evaluateTraitPrice(trait, {
    ...context,
    schoolTypes: context.schoolTypes ?? [],
    choices: acquisition.choices,
    additionalDiscount: betrothalDiscount(trait.slug, acquisition.choices, betrothed),
  });
  const purchase = trait.kind === "ADVANTAGE" && acquisition.mode === "PURCHASE";
  const cost = purchase && price.status === "PRICED" ? price.points : 0;
  if (price.status === "INVALID" && choiceStatus !== "INELIGIBLE")
    issues.push(`Choisissez une variante et des options valides pour ${trait.name} ${reference}.`);
  if (purchase && price.status === "REVIEW")
    issues.push(`Le coût de ${trait.name} doit être vérifié ${reference}.`);
  if (cost > 0 && cost > context.availableXp)
    issues.push("Le budget d’expérience est insuffisant.");

  return { issues, cost, awarded: 0, effects };
}

export type CampaignOptions = {
  traits: CampaignTrait[];
  context: Omit<AcquisitionContext, "availableXp">;
  schools: { id: string; name: string }[];
};

export function planCampaignTraits(
  options: CampaignOptions | undefined,
  choices: TraitAcquisition[],
  social: { honor: number | null; status: number | null },
  availableXp: number,
) {
  const entries: { trait: CampaignTrait; acquisition: TraitAcquisition; cost: number }[] = [];
  const ownedTraits = [...(options?.context.ownedTraits ?? [])];
  let status = social.status;
  let transition = false;
  let cost = 0;
  for (const acquisition of choices) {
    const trait = options?.traits.find((t) => t.id === acquisition.traitId);
    if (!trait || !options) return { error: "Cette option est indisponible." } as const;
    if (trait.effects?.some((effect) => effect.kind === "SCHOOL_TRANSITION")) {
      if (transition || !options.schools.some((s) => s.id === acquisition.schoolId))
        return { error: "Choisissez une nouvelle école disponible." } as const;
      transition = true;
    }
    const result = evaluateTraitAcquisition(trait, acquisition, {
      ...options.context,
      ownedTraits,
      availableXp: availableXp - cost,
      honorRank: social.honor === null ? undefined : Math.floor(social.honor / 10),
      statusRank: status === null ? undefined : Math.floor(status / 10),
    });
    if (result.issues.length) return { error: result.issues.join(" ") } as const;
    entries.push({ trait, acquisition, cost: result.cost });
    cost += result.cost;
    if (status !== null) status += result.effects.statusDelta * 10;
    ownedTraits.push({ ...trait, choices: acquisition.choices });
  }
  const { betrothed } = traitEffectsOf(
    ownedTraits.map((trait) => ({ trait, choices: trait.choices })),
  );
  return {
    entries,
    cost,
    transition,
    betrothed,
    statusRank: status === null ? undefined : Math.floor(status / 10),
  };
}
