import { z } from "zod";
import type { Attack, Equipment } from "./equipment-schema";
import type { CombatStats, Gear } from "./equipment";
import { limitDice, formatModifier } from "./dice";

const text = z.string().trim().min(1);
const dice = z.tuple([z.int().positive(), z.int().positive()]).refine(([r, k]) => r >= k);
const source = z.strictObject({ id: text, page: z.int().positive(), frequency: text.optional() });
const adjustment = z.int().optional();
const effect = source.extend({
  kind: z.enum(["variant", "modifier"]),
  target: z.enum([
    "all",
    "weapon",
    "blade",
    "melee",
    "meleeWeapon",
    "largeMelee",
    "strength",
    "heavy",
    "spear",
    "polearms",
    "handsOrPolearm",
    "bow",
    "ranged",
    "fan",
    "wakizashi",
    "attack",
    "fullAttack",
    "mounted",
    "mountedOrFull",
    "boar",
    "schoolSkill",
    "unarmed",
    "spell",
  ]),
  choice: z.strictObject({ key: text, value: text }).optional(),
  automatic: z.boolean().optional(),
  attackRolled: adjustment,
  attackKept: adjustment,
  damageRolled: adjustment,
  damageKept: adjustment,
  attack: adjustment,
  damageBonus: adjustment,
  ignore: z.int().positive().optional(),
  special: z
    .enum([
      "akodo",
      "eye",
      "crushing",
      "jigoku",
      "bishamon",
      "mantis",
      "kuni",
      "honorAttack",
      "halfHonor",
      "honorDamage",
      "keepStrength",
      "moto",
      "halfStrength",
      "riding",
      "honorBoth",
      "strengthBoth",
      "schoolDamage",
      "stamina",
      "doubleStrength",
      "offHand",
      "theology",
      "athletics",
      "deathseeker",
      "fireAttack",
      "agilityDamage",
      "airAttack",
      "strengthAttack",
      "purity",
      "blaze",
      "airFist",
      "burning",
      "flight",
      "hungry",
      "schoolAttack",
      "ambush",
      "wounds",
      "taintBonus",
      "taintDice",
      "honorGap",
      "higherHonor",
    ])
    .optional(),
});
export const combatActionSchema = z.union([
  effect,
  z.union([
    source.extend({
      kind: z.literal("spell"),
      damage: z.union([
        dice,
        z.enum(["airPlusTwo", "earth", "fire", "tail", "targetAir", "ward", "void", "bleeding"]),
      ]),
      options: z.record(text, dice).optional(),
    }),
    source.extend({
      kind: z.literal("spell"),
      damage: z.literal("summon"),
      weapon: z.enum(["yari", "katana", "bo", "tetsubo"]),
    }),
  ]),
  source.extend({
    kind: z.literal("kiho"),
    damage: z.enum(["taint", "star", "grapple", "contact"]),
  }),
  source.extend({ kind: z.literal("other"), damage: z.enum(["fire", "air"]) }),
]);
export type CombatAction = z.infer<typeof combatActionSchema> & {
  schoolId?: string;
  name: string;
  description: string;
  book: string;
  endPage?: number;
};
export type CombatEffect = Extract<CombatAction, { target: string }>;
export type DirectAction = Exclude<CombatAction, CombatEffect>;
export type CombatTraining = {
  actions: CombatAction[];
  rings: Partial<Record<"AIR" | "EARTH" | "FIRE" | "WATER" | "VOID", number>>;
  insight?: number;
  honor?: number;
  tattooRank?: number;
  castingRank?: number;
  schoolRanks: Record<string, number>;
  activeTattoos: string[];
};
// Convention de la table en l’absence d’arrondi explicite (p. 129 et 252).
function halfRank(rank: number) {
  return Math.round(rank / 2);
}

export function perceptionBonus(training?: CombatTraining) {
  return training?.actions.some((a) => "special" in a && a.special === "halfHonor")
    ? halfRank(training.honor ?? 0)
    : 0;
}

export function applies(
  e: CombatEffect,
  item: Gear,
  mode: Attack,
  stats: CombatStats,
  mounted: boolean,
) {
  const skill = mode.skillSlug;
  const weapon = mode.type === "MELEE";
  const hands = mode.type === "UNARMED";
  const rules = item.profile?.rules;
  switch (e.target) {
    case "spell":
      return false;
    case "all":
      return true;
    case "weapon":
      return !hands;
    case "blade":
      return weapon && (["kenjutsu", "knives", "polearms"].includes(skill) || !item.profile);
    case "melee":
      return weapon || hands;
    case "largeMelee":
      return weapon && rules?.size === "LARGE";
    case "meleeWeapon":
      return weapon;
    case "unarmed":
      return hands;
    case "strength":
      return (
        !!mode.damage && "addAttribute" in mode.damage && mode.damage.addAttribute === "STRENGTH"
      );
    case "heavy":
      return skill === "heavy-weapons";
    case "spear":
      return skill === "spears";
    case "polearms":
      return ["spears", "polearms"].includes(skill) && mode.attributes.includes("AGILITY");
    case "handsOrPolearm":
      return hands || skill === "polearms";
    case "bow":
      return mode.type === "BOW";
    case "ranged":
      return !weapon && !hands;
    case "fan":
      return skill === "war-fan";
    case "wakizashi":
      return item.profile?.slug === "wakizashi";
    case "attack":
      return stats.stance === "attack";
    case "fullAttack":
      return stats.stance === "fullAttack" && (weapon || hands);
    case "mounted":
      return mounted;
    case "mountedOrFull":
      return mounted || stats.stance === "fullAttack";
    case "boar":
      return (
        stats.stance === "fullDefense" &&
        (skill === "spears" || !!rules?.keywords?.includes("SAMURAI"))
      );
    case "schoolSkill":
      return stats.skills.some((s) => s.slug === skill && s.schoolSkill);
  }
}

export function weaponEffects(
  item: Gear,
  mode: Attack,
  stats: CombatStats,
  mounted: boolean,
  selected: string[],
  values: Record<string, number>,
) {
  const t = stats.training;
  const effects =
    t?.actions.filter(
      (a): a is CombatEffect => "target" in a && applies(a, item, mode, stats, mounted),
    ) ?? [];
  const result = {
    attack: 0,
    attackRolled: 0,
    attackKept: 0,
    damage: 0,
    damageRolled: 0,
    damageKept: 0,
    ignore: 0,
    offHand: false,
    flight: false,
    hungry: false,
    boar: false,
    attackStat: undefined as number | undefined,
    damageStat: undefined as number | undefined,
    baseDamage: undefined as number | undefined,
  };
  const strength = stats.attributes.STRENGTH ?? 0;
  const honor = t?.honor ?? 0;
  const skill = (slug: string) => stats.skills.find((s) => s.slug === slug)?.rank ?? 0;
  const automatic = effects
    .filter(
      (e) =>
        e.automatic || (e.special === "moto" && (mounted || item.profile?.slug === "scimitar")),
    )
    .map((e) => e.id);
  const active = effects.filter((e) => {
    if (
      e.special === "eye" &&
      effects.some((f) => f.special === "flight" && selected.includes(f.id))
    )
      return false;
    if (e.id.includes("-tattoo-") && !t?.activeTattoos.includes(e.id)) return false;
    return automatic.includes(e.id) || selected.includes(e.id);
  });
  for (const e of active) {
    const n = values[e.id] ?? 0;
    result.attack += e.attack ?? 0;
    result.attackRolled += e.attackRolled ?? 0;
    result.attackKept += e.attackKept ?? 0;
    result.damage += e.damageBonus ?? 0;
    result.damageRolled += e.damageRolled ?? 0;
    result.damageKept += e.damageKept ?? 0;
    result.ignore += e.ignore ?? 0;
    if (e.target === "boar") result.boar = true;
    switch (e.special) {
      case "jigoku":
        result.attack += n * (selected.includes(e.id + ":alternate") ? 2 : 1);
        break;
      case "crushing":
        if (mode.type === "UNARMED") result.ignore++;
        break;
      case "flight":
        result.flight = true;
        break;
      case "hungry":
        result.hungry = true;
        break;
      case "offHand":
        result.offHand = true;
        break;
      case "mantis":
        if (
          item.profile?.rules?.keywords?.includes("PEASANT") &&
          ["SMALL", "MEDIUM"].includes(item.profile.rules.size ?? "")
        )
          result.offHand = true;
        break;
      case "halfHonor":
        result.attack += halfRank(honor);
        break;
      case "honorAttack":
        result.attack += honor;
        break;
      case "honorDamage":
        result.damage += honor;
        break;
      case "honorBoth":
        result.damage += honor;
        result.attack += honor;
        break;
      case "riding":
        if (mounted && selected.includes(e.id + ":alternate")) result.damage += honor;
        else result.attack += honor;
        break;
      case "deathseeker":
        result.damage += honor;
        break;
      case "keepStrength":
        result.damageKept += strength + (selected.includes(e.id + ":alternate") ? 2 : 0);
        break;
      case "halfStrength":
        result.damageKept += Math.floor(strength / 2);
        break;
      case "strengthBoth":
        result.damageRolled += strength;
        result.attackRolled += strength;
        break;
      case "stamina":
        result.damage += stats.attributes.STAMINA ?? 0;
        break;
      case "doubleStrength":
        result.damageRolled += strength;
        break;
      case "theology":
        result.attack += 5 * skill("theology");
        break;
      case "athletics":
        result.attack += Math.ceil(skill("athletics") / 2);
        break;
      case "fireAttack":
        result.attack += t?.rings.FIRE ?? 0;
        break;
      case "agilityDamage":
        result.damageStat = stats.attributes.AGILITY;
        break;
      case "airAttack":
        result.attackStat = t?.rings.AIR;
        break;
      case "strengthAttack":
        result.attackStat = stats.attributes.STRENGTH;
        break;
      case "purity":
        result.baseDamage = t?.honor;
        break;
      case "blaze":
        result.damage += (t?.rings.FIRE ?? 0) + (t?.tattooRank ?? 0);
        break;
      case "airFist":
        result.damage -= t?.rings.AIR ?? 0;
        break;
      case "burning":
        if (selected.includes(e.id + ":alternate")) {
          result.attackRolled++;
          result.attackKept++;
        }
        break;
      case "schoolAttack":
        result.attack += t?.schoolRanks[e.schoolId ?? ""] ?? 0;
        break;
      case "ambush": {
        const rank = t?.schoolRanks[e.schoolId ?? ""] ?? 0;
        result.attackRolled += selected.includes(e.id + ":alternate") ? halfRank(rank) : rank;
        break;
      }
      case "wounds":
        result.attack += Math.floor(n / 2);
        break;
      case "taintBonus":
        result.damage += strength + n;
        break;
      case "taintDice":
        result.damageRolled += strength + n;
        break;
      case "honorGap":
        result.attack += honor - n;
        break;
      case "higherHonor":
        result.attack += Math.max(0, honor - n);
        result.damage += Math.max(0, honor - n);
        break;
    }
  }
  if (stats.stance === "fullAttack" && effects.some((e) => e.special === "deathseeker"))
    result.attackRolled++;
  return { effects, automatic, ...result };
}

export function tailAttack(agility?: number, rank?: number) {
  if (!agility || !rank) return null;
  const pool = { rolled: agility + 2 * rank, kept: agility };
  const capped = limitDice(pool.rolled, pool.kept);
  return {
    pool,
    notation: capped.pool.rolled + "g" + capped.pool.kept + formatModifier(capped.modifier),
  };
}

export function selectEffect(
  e: CombatEffect,
  effects: CombatEffect[],
  selected: string[],
  id: string,
  checked: boolean,
) {
  const exclusive = e.special === "flight" || e.special === "eye";
  const others = selected.filter(
    (key) =>
      key !== id &&
      key !== id + ":alternate" &&
      !(
        exclusive &&
        effects.some((a) => (a.special === "flight" || a.special === "eye") && a.id === key)
      ) &&
      !(e.id.includes("-kata-") && key.includes("-kata-")),
  );
  return checked ? [...others, id] : others;
}

export function actionDamage(
  a: DirectAction,
  t: CombatTraining,
  option = "",
  extra = 0,
  selected: string[] = [],
  damageRaises = 0,
) {
  const { AIR, EARTH, FIRE, VOID } = t.rings;
  const d = ("options" in a && a.options?.[option]) || a.damage;
  if (d === "taint" || d === "summon") return null;
  if (d === "grapple") return { fixed: EARTH };
  if (d === "contact") return { fixed: FIRE };
  if (d === "bleeding") return { fixed: 1 };
  if (d === "ward") return { fixed: FIRE && t.insight ? FIRE + t.insight : undefined };
  if (
    d === "targetAir" &&
    (!Number.isSafeInteger(extra) ||
      extra < 1 ||
      !Number.isSafeInteger(damageRaises) ||
      damageRaises < 0)
  )
    return null;
  const rank =
    d === "targetAir"
      ? extra
      : d === "earth"
        ? EARTH && Math.max(1, EARTH - extra)
        : d === "air" || d === "airPlusTwo"
          ? AIR
          : d === "void"
            ? VOID
            : FIRE;
  const counts = Array.isArray(d) ? d : rank ? [rank, rank] : null;
  if (!counts) return null;
  let [rolled, kept] = counts;
  if (d === "targetAir") rolled += damageRaises;
  if (d === "airPlusTwo") rolled += 2;
  if (d === "air") rolled += Math.min(extra, t.schoolRanks[a.schoolId ?? ""] ?? 0);
  let modifier = 0;
  if (a.kind === "spell")
    for (const e of t.actions) {
      if (!("target" in e) || e.target !== "spell" || !selected.includes(e.id)) continue;
      rolled += e.damageRolled ?? 0;
      kept += e.damageKept ?? 0;
      if (e.special === "schoolDamage") modifier += t.schoolRanks[e.schoolId ?? ""] ?? 0;
    }
  const capped = limitDice(rolled, kept, modifier);
  return {
    pool: { rolled, kept },
    modifier,
    notation: capped.pool.rolled + "g" + capped.pool.kept + formatModifier(capped.modifier),
  };
}

// Default forms only. The spell provides its own rating and does not create an inventory item.
export function summonedWeapon(
  action: Extract<DirectAction, { weapon: string }>,
  catalog: Equipment[],
): Gear | undefined {
  const profile = catalog.find((row) => row.slug === action.weapon);
  const mode = profile?.rules?.attacks?.find((m) => m.type === "MELEE");
  if (!profile || !mode) return;
  return {
    profile,
    category: "WEAPON",
    id: action.id,
    equipmentId: profile.id,
    name: action.name,
    quantity: 1,
    notes: "",
    custom: null,
    equipped: false,
    attacks: [
      {
        type: "MELEE",
        skillSlug: mode.skillSlug,
        attributes: mode.attributes,
        damage: {
          rolled: ["yari", "bo"].includes(action.weapon) ? 1 : 2,
          kept: action.weapon === "yari" ? 1 : 2,
          addAttribute: "STRENGTH",
        },
      },
    ],
  };
}

export function spellCombatBonuses(actions: CombatAction[], keywords: string[]) {
  const kuni = actions.find((a) => "special" in a && a.special === "kuni");
  const bishamon = actions.find((a) => "special" in a && a.special === "bishamon");
  const contexts = [];
  if (kuni)
    contexts.push({
      label: kuni.name + " · créature non humaine (p. " + kuni.page + ")",
      rolled: 1,
    });
  if (bishamon && keywords.includes("battle")) {
    contexts.push({
      label: bishamon.name + " · emplacement manuel (p. " + bishamon.page + ")",
      rolled: 1,
    });
    if (kuni) contexts.push({ label: kuni.name + " et " + bishamon.name, rolled: 2 });
  }
  return { contexts, freeRaise: !!kuni && keywords.includes("jade") };
}
