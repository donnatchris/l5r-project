import type { z } from "zod";
import type { TraitOption } from "./character-catalog";
import { weaknessAttributeSchema } from "./catalog-schemas";
import type { CharacterDraft } from "./character-schema";

type Selection = CharacterDraft["traits"][number];
type SelectedTrait = {
  trait: Pick<TraitOption, "slug" | "effects">;
  choices: Selection["choices"];
};

export function activeTraitEffects({ trait, choices }: SelectedTrait) {
  return (trait.effects ?? []).filter(({ when }) => !when || choices[when.key] === when.value);
}

export function needsTraitAgreement(trait: TraitOption, choices: Selection["choices"]) {
  const { gmAgreement, gmAgreementFor } = trait.prerequisites ?? {};
  return (
    gmAgreement === true ||
    (gmAgreementFor !== undefined && choices[gmAgreementFor.key] === gmAgreementFor.value) ||
    Boolean(trait.pricing?.adjudicatedExtra && choices[trait.pricing.adjudicatedExtra.key])
  );
}

export function hasTraitAgreement({ agreement, choices }: Selection) {
  if (!agreement?.note) return false;
  return (
    Object.keys(choices).length === Object.keys(agreement.choices).length &&
    Object.entries(choices).every(([key, value]) => agreement.choices[key] === value)
  );
}

export function traitEffectIssue(selected: SelectedTrait, others: readonly SelectedTrait[]) {
  for (const effect of activeTraitEffects(selected)) {
    if (
      effect.kind === "REQUIRES_TRAIT" &&
      !others.some(({ trait }) => trait.slug === effect.traitSlug)
    )
      return "Il manque un prérequis propre à cette variante.";
    if (
      effect.kind === "EXCLUDES_TRAIT" &&
      others.some(({ trait }) => trait.slug === effect.traitSlug)
    )
      return "Cette variante est incompatible avec une sélection du personnage.";
  }
  if (
    others.some((other) =>
      activeTraitEffects(other).some(
        (effect) => effect.kind === "EXCLUDES_TRAIT" && effect.traitSlug === selected.trait.slug,
      ),
    )
  )
    return "Cette sélection est incompatible avec une variante du personnage.";
}

export function traitEffectsOf(selections: readonly SelectedTrait[]) {
  const effects = {
    statusDelta: 0,
    kihoRate: false,
    weaknesses: [] as z.infer<typeof weaknessAttributeSchema>[],
    equipment: [] as string[],
    freeSkills: [] as string[],
    betrothed: undefined as string | undefined,
  };
  for (const selected of selections) {
    for (const effect of activeTraitEffects(selected)) {
      if (effect.kind === "KIHO_RATE") effects.kihoRate = true;
      if (effect.kind === "STATUS") effects.statusDelta += effect.delta;
      if (effect.kind === "FREE_SKILL_RANK") effects.freeSkills.push(effect.skillSlug);
      if (effect.kind === "EQUIPMENT") effects.equipment.push(effect.name);
      if (effect.kind === "HEIRLOOM") {
        const name = selected.choices[effect.key];
        if (typeof name === "string" && name.trim()) effects.equipment.push(name.trim());
      }
      if (effect.kind === "WEAKNESS") {
        const attribute = weaknessAttributeSchema.safeParse(selected.choices[effect.key]);
        if (attribute.success) effects.weaknesses.push(attribute.data);
      }
      if (effect.kind === "BETROTHAL") {
        const person = selected.choices[effect.key];
        if (typeof person === "string" && person.trim())
          effects.betrothed = person.trim().normalize("NFC").toLocaleLowerCase("fr");
      }
    }
  }
  return effects;
}

export function betrothalDiscount(slug: string, choices: Selection["choices"], betrothed?: string) {
  if (!betrothed) return 0;
  if (["gentry", "social-position", "wealthy"].includes(slug)) return 2;
  const person = choices.person;
  return slug === "kharmic-tie" &&
    typeof person === "string" &&
    person.trim().normalize("NFC").toLocaleLowerCase("fr") === betrothed
    ? 2
    : 0;
}
