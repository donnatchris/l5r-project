import { weaponEffects, type CombatTraining } from "./combat-actions";
import { readyWeapon, attackContexts } from "./masteries";
import { limitDice, formatModifier } from "./dice";
import type { Attack, Custom, Equipment, ItemInput } from "./equipment-schema";
export type InventoryItem = ItemInput & { id: string; equipped: boolean };
export type Stance = "attack" | "fullAttack" | "defense" | "fullDefense";
export type CombatStats = {
  training?: CombatTraining;
  water?: number;
  air?: number;
  stance?: Stance;
  fullDefenseRoll?: number;
  attributes: Partial<Record<string, number>>;
  skills: readonly {
    slug: string;
    schoolSkill?: boolean;
    rank: number;
    selectedEmphases: string[];
  }[];
};
export type Gear = InventoryItem & {
  profile?: Equipment;
  category: Equipment["category"];
  attacks: Attack[];
};
export function equipmentList(items: InventoryItem[], catalog: Equipment[]): Gear[] {
  const unarmed = catalog.find((c) => c.slug === "unarmed");
  const all = [...items];
  if (unarmed)
    all.unshift({
      id: "unarmed",
      equipmentId: unarmed.id,
      quantity: 1,
      name: unarmed.name,
      notes: "",
      custom: null,
      equipped: false,
    });
  return all.flatMap((item) => {
    const legacyPair = !item.custom && !item.equipmentId && /^daisho$/i.test(item.name);
    const profiles = legacyPair
      ? catalog.filter((c) => c.slug === "katana" || c.slug === "wakizashi")
      : [catalog.find((c) => c.id === item.equipmentId)];
    return (profiles.length ? profiles : [undefined]).map((profile) => {
      const weapon = item.custom?.weapon;
      const attacks: Attack[] = weapon
        ? [
            {
              type: "MELEE",
              skillSlug: weapon.skillSlug,
              attributes: [weapon.attribute],
              damage: {
                rolled: weapon.rolled,
                kept: weapon.kept,
                ...(weapon.addStrength && { addAttribute: "STRENGTH" as const }),
              },
            },
          ]
        : (profile?.rules?.attacks ?? []);
      const category =
        profile?.category ?? (weapon ? "WEAPON" : item.custom?.armor ? "ARMOR" : "MISCELLANEOUS");
      return { ...item, profile, attacks, category };
    });
  });
}
export function availableWeapons(items: Gear[]) {
  return items.filter((item) => item.attacks.length > 0);
}

type Effect = Custom["effects"][number];
function effectsFor(item: Gear, selected: string[]) {
  return (item.custom?.effects ?? []).filter(
    (e, i) => !e.conditional || selected.includes(item.id + ":" + i),
  );
}
function bonus(effects: Effect[], target: Effect["target"]) {
  return effects.reduce((n, e) => (e.target === target ? n + e.value : n), 0);
}
// Core Rulebook pp. 81–85, 142–143, 198.
export function defense(items: Gear[], stats: CombatStats, mounted: boolean, selected: string[]) {
  const active = items.filter((i) => i.equipped);
  const armor = active.find((i) => i.category === "ARMOR");
  const rules = armor?.profile?.rules;
  const armorBonus =
    armor?.custom?.armor?.armorTnBonus ??
    (mounted ? rules?.mountedArmorTnBonus : undefined) ??
    rules?.armorTnBonus ??
    0;
  const rank = active.some((i) => i.profile?.slug === "war-fan")
    ? (stats.skills.find((s) => s.slug === "war-fan")?.rank ?? 0)
    : 0;
  const effects = active.flatMap((i) => effectsFor(i, selected));
  const reflexes = stats.attributes.REFLEXES;
  const fanBonus = rank >= 7 ? 3 : rank >= 5 ? 1 : 0;
  const defenseRank = stats.skills.find((s) => s.slug === "defense")?.rank ?? 0;
  const fullAttackAllowed =
    !mounted || stats.skills.some((s) => s.slug === "horsemanship" && s.rank >= 3);
  const mastery = defenseRank >= 5 ? 3 : 0;
  const stanceBonus =
    stats.stance === "defense"
      ? (stats.air ?? 0) + defenseRank + mastery
      : stats.stance === "fullDefense"
        ? Math.ceil((stats.fullDefenseRoll ?? 0) / 2) + mastery
        : stats.stance === "fullAttack" && fullAttackAllowed
          ? -10
          : 0;
  return {
    armor,
    fanBonus,
    stanceBonus,
    fullAttackAllowed,
    defenseRank,
    canKeepDefense: defenseRank >= 3,
    simpleAction: stats.stance !== "fullDefense" || defenseRank >= 7,
    defensePool:
      reflexes && reflexes > 0 ? { rolled: reflexes + defenseRank, kept: reflexes } : null,
    tn:
      reflexes === undefined
        ? null
        : 5 + reflexes * 5 + armorBonus + stanceBonus + fanBonus + bonus(effects, "armor"),
    reduction:
      (armor?.custom?.armor?.reduction ?? rules?.reduction ?? 0) + bonus(effects, "reduction"),
  };
}
export type Roll = {
  pool: { rolled: number; kept: number };
  modifier: number;
  explodeTens: boolean;
  explodeNines: boolean;
  rerollOnes: boolean;
  notation: string;
};
function roll(
  rolled: number,
  kept: number,
  modifier: number,
  explodeTens = true,
  explodeNines = false,
  rerollOnes = false,
): Roll | null {
  if (rolled < 1 || kept < 1 || kept > rolled) return null;
  const capped = limitDice(rolled, kept, modifier);
  return {
    pool: { rolled, kept },
    modifier,
    explodeTens,
    explodeNines,
    rerollOnes,
    notation: `${capped.pool.rolled}g${capped.pool.kept}${formatModifier(capped.modifier)}`,
  };
}
export function attackItems(item: Gear, inventory: Gear[]) {
  return [
    item,
    ...inventory.filter(
      (other) => other.equipped && other.category !== "WEAPON" && other.id !== item.id,
    ),
  ];
}
export type Situation = {
  inventory?: Gear[];
  mounted?: boolean;
  moved?: boolean;
  largeTarget?: boolean;
  arrow?: Equipment;
  attribute?: Attack["attributes"][number];
  selected?: string[];
  armor?: Gear;
  meleeRange?: boolean;
  distance?: number;
  targetReduction?: number;
  values?: Record<string, number>;
  taintDice?: number;
  summoned?: boolean;
};
export function armorPenalty(
  item: Gear | undefined,
  mounted: boolean,
  skill: string,
  attribute: Attack["attributes"][number],
) {
  const armor = item?.profile?.rules?.tnPenalty;
  return armor &&
    !(mounted && armor.unlessMounted) &&
    (armor.attributes?.includes(attribute) || armor.skills?.includes(skill))
    ? armor.increase
    : 0;
}
// Core Rulebook pp. 77–78, 140–143, 198–205. Ratings are not complete dice pools.
export function weaponRolls(item: Gear, mode: Attack, stats: CombatStats, context: Situation = {}) {
  const { mounted, moved, arrow, selected = [] } = context;
  const effects = attackItems(item, context.inventory ?? []).flatMap((source) =>
    effectsFor(source, selected),
  );
  const skill = stats.skills.find((s) => s.slug === mode.skillSlug);
  const rank = skill?.rank ?? 0;
  const schoolRank =
    context.summoned &&
    (rank === 0 || ["kenjutsu", "heavy-weapons"].includes(mode.skillSlug)) &&
    selected.includes("schoolRank")
      ? stats.training?.castingRank
      : undefined;
  const attackRank = schoolRank ?? rank;
  const attribute = context.attribute ?? mode.attributes[0];
  const action = weaponEffects(item, mode, stats, !!mounted, selected, context.values ?? {});
  const trait = action.attackStat ?? stats.attributes[attribute];
  const strength = stats.attributes.STRENGTH;
  const rules = item.profile?.rules;
  const emphasis =
    mode.skillSlug === "athletics"
      ? "Lancer"
      : mode.type === "UNARMED"
        ? "Arts martiaux"
        : rules?.emphasisSlug
          ? item.profile?.name
          : null;
  const hasEmphasis = !!emphasis && !!skill?.selectedEmphases.includes(emphasis);
  const bow = mode.type === "BOW";
  const spear = mode.skillSlug === "spears";
  const ninja = mode.skillSlug === "ninjutsu";
  const tooWeak =
    mode.minimumStrength !== undefined &&
    (strength === undefined || strength < mode.minimumStrength);
  const range =
    (mode.rangeFeet ?? 0) *
      (bow ? (arrow?.rules?.rangeMultiplier ?? 1) * (rank >= 5 ? 1.5 : 1) : 1) +
    (spear && rank >= 5 && mode.type === "THROWN" ? 5 : 0);
  const distance = context.distance ?? 0;
  const beyond = range > 0 && distance > range * (bow && !action.flight ? 2 : 1);
  const penalty = bow ? Math.ceil(Math.max(0, distance - range) / 50) : 0;
  let tn = armorPenalty(context.armor, !!mounted, mode.skillSlug, attribute);
  if (mode.attackTnModifier?.condition === (mounted ? "MOUNTED" : "ON_FOOT"))
    tn += mode.attackTnModifier.increase;
  if (mode.attackTnIncreaseWithoutMove && !moved)
    tn += mounted
      ? mode.attackTnIncreaseWithoutMove.mounted
      : mode.attackTnIncreaseWithoutMove.onFoot;
  // p. 84, 139–143. L’Attaque totale ne s’applique qu’en mêlée.
  const melee = mode.type === "MELEE" || mode.type === "UNARMED";
  const fullAttack =
    stats.stance === "fullAttack" &&
    melee &&
    (!mounted || stats.skills.some((s) => s.slug === "horsemanship" && s.rank >= 3));
  const ignoreOffHand =
    action.offHand || (rank >= 3 && ["knives", "war-fan"].includes(mode.skillSlug));
  const offHandPenalty =
    selected.includes("offHand") && !ignoreOffHand
      ? rules?.size === "SMALL"
        ? 5
        : rules?.size === "MEDIUM"
          ? 10
          : rules?.size === "LARGE"
            ? 15
            : 0
      : 0;
  const ignoredReduction =
    action.ignore +
    (rank >= 3 && mode.skillSlug === "heavy-weapons"
      ? 2
      : rank >= 3 && spear && melee && selected.includes("firstRound")
        ? 3
        : 0);
  const reduction =
    context.targetReduction === undefined
      ? undefined
      : Math.max(0, context.targetReduction - ignoredReduction);
  const attack =
    trait && !tooWeak && !beyond
      ? roll(
          trait +
            action.attackRolled +
            attackRank +
            (fullAttack ? 2 : 0) +
            bonus(effects, "attackRolled") -
            penalty,
          trait + action.attackKept + (fullAttack ? 1 : 0) + bonus(effects, "attackKept"),
          action.attack +
            bonus(effects, "attack") -
            offHandPenalty -
            (bow && context.meleeRange ? 10 : 0),
          attackRank > 0,
          false,
          hasEmphasis,
        )
      : null;
  let rating = bow
    ? arrow?.rules?.damage
    : mounted && moved && mode.mountedAfterMoveDamage
      ? mode.mountedAfterMoveDamage
      : mode.damage;
  for (const upgrade of mode.damageByRank ?? []) if (rank >= upgrade.rank) rating = upgrade.damage;
  let damage: Roll | null = null;
  const fixed =
    rating && "fixedWounds" in rating ? rating.fixedWounds + bonus(effects, "damage") : null;
  if (rating && "rolled" in rating && !tooWeak && !beyond) {
    const add = bow || ("addAttribute" in rating && rating.addAttribute === "STRENGTH");
    if (!add || strength !== undefined) {
      let rolled =
        (action.baseDamage ?? rating.rolled) +
        action.damageRolled +
        (context.taintDice ?? 0) +
        bonus(effects, "damageRolled");
      let kept = rating.kept + action.damageKept + bonus(effects, "damageKept");
      if (add && strength !== undefined && action.baseDamage === undefined)
        rolled += bow
          ? Math.min(strength, (mode.bowStrength ?? 0) + (rank >= 7 ? 1 : 0))
          : (action.damageStat ?? strength);
      if (rank >= 3) {
        if (mode.type === "UNARMED" || (ninja && !mode.damageByRank)) {
          rolled++;
          if (rank >= 7) kept++;
        }
        if (mode.skillSlug === "kenjutsu") rolled++;
        if (mode.skillSlug === "polearms" && rank >= 5 && context.largeTarget) rolled++;
        if (mode.skillSlug === "staves" && rank >= 7 && rules?.size === "SMALL") rolled++;
      }
      damage = roll(
        rolled,
        kept,
        (context.summoned && mode.skillSlug === "kenjutsu" && rank > 0
          ? (stats.training?.honor ?? 0)
          : 0) +
          action.damage +
          bonus(effects, "damage"),
        ninja ? rank >= 5 : mode.explodeTens !== false,
        rank >= 7 && ["kenjutsu", "heavy-weapons"].includes(mode.skillSlug),
      );
    }
  }
  const multiplier = action.flight
    ? 0
    : bow
      ? arrow?.rules?.armorBonusMultiplier
      : mode.skillSlug === "staves" && rank >= 3
        ? undefined
        : (mode.armorBonusMultiplier ?? rules?.armorBonusMultiplier);
  const grapple =
    mode.type === "UNARMED" ||
    (mode.skillSlug === "chain-weapons" && rank >= 3) ||
    !!rules?.canInitiateAndMaintainGrapple;
  const contexts = attackContexts(mode.skillSlug, rank, item.profile?.slug);
  if (action.effects.some((e) => e.special === "akodo"))
    contexts.push({ label: "La Voie du Lion · Augmentation gratuite", raise: true });
  if (action.effects.some((e) => e.special === "akodo" || e.special === "crushing"))
    contexts.push({ label: "Ignorer le bonus d’armure", ignoreArmor: true });
  if (grapple)
    contexts.push({
      label: "Engager une lutte",
      ignoreArmor: true,
      raise: mode.skillSlug === "jiujutsu" && rank >= 5,
    });
  return {
    attack,
    action,
    ready: readyWeapon(
      mode.skillSlug,
      rank,
      item.profile?.slug,
      rules?.size,
      stats.skills.find((s) => s.slug === "iaijutsu")?.rank,
    ),
    grapple,
    contexts,
    ignoreOffHand,
    offHandPenalty,
    ignoredReduction,
    reduction,
    damage,
    fixed,
    hasEmphasis,
    rank,
    attribute,
    range,
    tn,
    multiplier,
    tooWeak,
    beyond,
    penalty,
    voidDamage: !!rules?.voidDamageBonus,
  };
}

export function startingArmorIndex(items: readonly { profile?: { category: string } }[]) {
  return items.findIndex((item) => item.profile?.category === "ARMOR");
}
