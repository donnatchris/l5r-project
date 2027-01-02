import { formatModifier, limitDice } from "./dice";

export type RollContext = {
  label: string;
  rolled?: number;
  kept?: number;
  modifier?: number;
  tnReduction?: number;
  raise?: boolean;
  ignoreArmor?: boolean;
};

// Livre de base, p. 79, 133. Les augmentations de manœuvre restent réservées à leur effet.
export function masteryBenefits(
  rank: number,
  context?: RollContext,
  lowerTn = false,
  focusRaise = false,
) {
  const universal = rank === 10;
  return {
    freeRaises: Number(universal && !lowerTn) + Number(!!context?.raise) + Number(focusRaise),
    tnReduction: (context?.tnReduction ?? 0) + (universal && lowerTn ? 5 : 0),
  };
}

export function poolLabel(pool: { rolled: number; kept: number }, modifier = 0) {
  const capped = limitDice(pool.rolled, pool.kept, modifier);
  return `${capped.pool.rolled}g${capped.pool.kept}${formatModifier(capped.modifier)}`;
}

// Livre de base p. 135–146. Le type du jet dépend de la situation déclarée.
export function skillContexts(slug: string, rank: number, hunting = 0): RollContext[] {
  if (slug === "stealth" && hunting >= 5)
    return [{ label: "Milieu sauvage · Chasse +1g0", rolled: 1 }];
  if (slug === "acting" && rank >= 3)
    return [{ label: "Créer un déguisement", tnReduction: rank >= 7 ? 15 : rank >= 5 ? 10 : 5 }];
  if (slug === "forgery" && rank >= 3)
    return [
      {
        label: rank >= 7 ? "Créer un faux +1g1" : "Créer un faux +1g0",
        rolled: 1,
        kept: rank >= 7 ? 1 : 0,
      },
      ...(rank >= 5 ? [{ label: "Détecter un faux +1g0", rolled: 1 }] : []),
    ];
  if (rank < 5) return [];
  switch (slug) {
    case "courtier":
    case "etiquette":
      return [{ label: "Opposition +1g0", rolled: 1 }];
    case "chain-weapons":
      return [{ label: "Opposition contre une cible prise +1g0", rolled: 1 }];
    case "intimidation":
    case "investigation":
    case "sincerity":
    case "temptation":
      return [{ label: "Opposition +5", modifier: 5 }];
    case "engineering":
    case "sailing":
      return [{ label: "Coopératif ou cumulatif +5", modifier: 5 }];
    case "calligraphy":
      return [{ label: "Déchiffrer un code +10", modifier: 10 }];
    case "meditation":
      return [{ label: "Jeûne", tnReduction: 5 }];
    default:
      return [];
  }
}

export function attackContexts(slug: string, rank: number, weapon?: string): RollContext[] {
  const maneuver = (label: string) => ({ label, raise: true });
  if (rank < 5) return [];
  switch (slug) {
    case "chain-weapons":
      return rank >= 7 ? [maneuver("Désarmement"), maneuver("Renversement")] : [];
    case "heavy-weapons":
    case "staves":
      return [maneuver("Renversement")];

    case "knives":
      return [
        ...(weapon === "sai" || weapon === "jitte" ? [maneuver("Désarmement")] : []),
        ...(rank >= 7 ? [maneuver("Attaque supplémentaire")] : []),
      ];
    default:
      return [];
  }
}

// Duel, p. 87 et 140.
export function focusContexts(rank: number): RollContext[] {
  const dice = rank >= 7 ? 2 : 1;
  return [
    { label: `Évaluation supérieure d’au moins 10 +${dice}g${dice}`, rolled: dice, kept: dice },
  ];
}

// p. 85, 139, 145. Le gain du rang 7 ne modifie pas le plafond du round.
export function movement(water: number, athletics: number, terrain: number, stealth?: number) {
  const relief = athletics >= 5 ? 2 : athletics >= 3 ? 1 : 0;
  const effective = Math.max(1, water - Math.max(0, terrain - relief));
  return {
    free: stealth === undefined || stealth >= 7 ? effective * 5 : 0,
    simple: effective * (stealth === undefined || stealth >= 5 ? 10 : stealth >= 3 ? 5 : 1),
    maximum: effective * 20,
    extra: athletics >= 7 ? 5 : 0,
  };
}

export function healingPool(rank: number) {
  return { rolled: rank >= 5 ? 2 : 1, kept: 1 };
}

export function recoveryHint(slug: string, rank: number) {
  if (slug === "meditation")
    return `Récupération réussie · jusqu’à ${rank >= 7 ? "3 points" : rank >= 3 ? "2 points" : "1 point"} de Vide.`;
  if (slug === "tea-ceremony")
    return `En cas de succès · ${rank >= 5 ? "2 points" : "1 point"} de Vide par participant.`;
}

export function readyWeapon(
  skill: string,
  rank: number,
  weapon?: string,
  size?: string,
  iaijutsu = 0,
) {
  if (
    (weapon === "katana" && iaijutsu >= 3) ||
    (skill === "kenjutsu" && rank >= 5) ||
    (rank >= 7 &&
      (skill === "spears" || skill === "polearms" || (skill === "staves" && size === "LARGE")))
  )
    return "Préparation gratuite";
  if (skill === "kyujutsu" && rank >= 3) return "Bander l’arc · action simple";
}

export function netWounds(total: number, reduction: number) {
  return Math.max(0, total - reduction);
}

export function armorAdjustment(
  multiplier: number | undefined,
  bonus: number,
  context?: RollContext,
) {
  return ((context?.ignoreArmor ? 0 : (multiplier ?? 1)) - 1) * bonus;
}
