import { z } from "zod";

const text = z.string().trim().min(1);
const slug = text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const positive = z.int().positive();
const count = z.int().nonnegative();
const money = z.object({ amount: positive, currency: z.enum(["KOKU", "BU", "ZENI"]) });
const per = z.object({ quantity: positive, unit: text }).optional();
const price = z.discriminatedUnion("type", [
  money.extend({ type: z.enum(["FIXED", "MINIMUM"]), per }),
  z.object({
    type: z.literal("VARIANTS"),
    options: money.extend({ material: text }).array().min(2),
  }),
  z.object({ type: z.literal("RANGE"), minimum: money, maximum: money, per }),
  z.object({ type: z.literal("NOT_NORMALLY_SOLD") }),
]);
const dice = z.object({ rolled: count, kept: positive });
const damage = dice.extend({ addAttribute: z.literal("STRENGTH").optional() });
const trait = z.enum([
  "AGILITY",
  "REFLEXES",
  "STRENGTH",
  "AWARENESS",
  "INTELLIGENCE",
  "PERCEPTION",
  "STAMINA",
  "WILLPOWER",
  "VOID",
]);
const attack = z
  .strictObject({
    type: z.enum(["MELEE", "UNARMED", "THROWN", "BOW", "RANGED"]),
    skillSlug: slug,
    attributes: trait.array().nonempty(),
    variant: z.enum(["KAMA", "WEIGHT", "CRESCENT_BLADE", "SHIELD"]).optional(),
    damage: z.union([damage, z.object({ fixedWounds: positive })]).optional(),
    rangeFeet: positive.optional(),
    bowStrength: positive.optional(),
    minimumStrength: positive.optional(),
    ammunitionCategory: z.literal("AMMUNITION").optional(),
    strengthLimitedByArcher: z.boolean().optional(),
    attackTnModifier: z
      .object({ condition: z.enum(["MOUNTED", "ON_FOOT"]), increase: positive })
      .optional(),
    damageByRank: z.array(z.object({ rank: positive, damage: dice })).optional(),
    armorBonusMultiplier: count.optional(),
    reloadAction: text.optional(),
    explodeTens: z.boolean().optional(),
    mountedAfterMoveDamage: damage.optional(),
    attackTnIncreaseWithoutMove: z.object({ mounted: positive, onFoot: positive }).optional(),
  })
  .refine((a) => (a.type === "BOW" ? !!a.bowStrength : !!a.damage));
export type Attack = z.infer<typeof attack>;
const rules = z
  .strictObject({
    armorTnBonus: count,
    reduction: count,
    mountedArmorTnBonus: count,
    countsAs: text,
    tnPenalty: z.object({
      increase: positive,
      skills: slug.array().optional(),
      attributes: trait.array().optional(),
      skillRollsOnly: z.boolean().optional(),
      unlessMounted: z.boolean().optional(),
    }),
    alwaysAvailable: z.boolean(),
    attacks: attack.array().nonempty(),
    damage: dice,
    armorBonusMultiplier: count,
    rangeMultiplier: z.number().positive(),
    whistles: z.boolean(),
    freeRaises: positive,
    condition: text,
    size: text,
    keywords: text.array(),
    emphasisSlug: slug,
    canInitiateAndMaintainGrapple: z.boolean(),
    breaksAboveWoundsPerAttack: positive,
    voidDamageBonus: dice.extend({ cost: positive, maximumUsesPerRoll: positive }),
    concealmentSize: text,
    hoursPerFlask: positive,
    uses: positive,
    arrowCapacity: positive,
    approximateMonthlyUpkeep: money,
    choose: positive,
    options: z.array(
      z.strictObject({
        slug,
        name: text,
        equipmentSlug: slug.optional(),
        contents: slug.array().optional(),
        quantity: positive.optional(),
        quantityEach: positive.optional(),
        lengthFeet: positive.optional(),
      }),
    ),
  })
  .partial();
export const categoryLabels = {
  WEAPON: "Armes",
  ARMOR: "Armures",
  AMMUNITION: "Munitions",
  CLOTHING: "Vêtements et accessoires",
  MISCELLANEOUS: "Objets divers",
  MOUNT: "Montures",
  PACK: "Paquetage",
} as const;
const category = z.enum(Object.keys(categoryLabels) as (keyof typeof categoryLabels)[]);
export const equipmentSchema = z
  .strictObject({
    id: slug,
    slug,
    name: text,
    category,
    description: text,
    sourcebookId: slug,
    sourcePageStart: positive,
    sourcePageEnd: positive.nullish(),
    price: price.optional(),
    priceText: text.optional(),
    rules: rules.optional(),
    specialRules: text.optional(),
    aliases: text.array().optional(),
    groupRules: text.optional(),
    groupSourcePageStart: positive.optional(),
    sourceNote: text.optional(),
  })
  .refine((x) => {
    switch (x.category) {
      case "WEAPON":
        return !!x.rules?.attacks;
      case "ARMOR":
        return x.rules?.armorTnBonus !== undefined && x.rules.reduction !== undefined;
      case "AMMUNITION":
        return !!x.rules?.damage;
      case "PACK":
        return !!x.rules?.choose && (x.rules.options?.length ?? 0) >= x.rules.choose;
      default:
        return true;
    }
  });
export type Equipment = z.infer<typeof equipmentSchema>;
export const effectLabels = {
  attack: "Attaque · total",
  attackRolled: "Attaque · dés lancés",
  attackKept: "Attaque · dés gardés",
  damage: "Dégâts · total",
  damageRolled: "Dégâts · dés lancés",
  damageKept: "Dégâts · dés gardés",
  armor: "ND d’armure",
  reduction: "Réduction",
};
const effect = z.object({
  label: text.max(80),
  target: z.enum(Object.keys(effectLabels) as (keyof typeof effectLabels)[]),
  value: z.int().min(-100).max(100),
  conditional: z.boolean(),
});
export const customSchema = z
  .strictObject({
    description: z.string().max(4000),
    effects: effect.array().max(20),
    weapon: z
      .object({
        skillSlug: slug.max(100),
        attribute: trait,
        rolled: count.max(20),
        kept: positive.max(20),
        addStrength: z.boolean(),
      })
      .optional(),
    armor: z.object({ armorTnBonus: count.max(100), reduction: count.max(100) }).optional(),
  })
  .refine((c) => !(c.weapon && c.armor));
export type Custom = z.infer<typeof customSchema>;
export const itemSchema = z
  .object({
    name: text.max(150),
    quantity: positive.max(9999),
    notes: z.string().max(2000),
    equipmentId: slug.nullable(),
    custom: customSchema.nullable(),
  })
  .refine((i) => !i.equipmentId || (!i.custom?.armor && !i.custom?.weapon));
export type ItemInput = z.infer<typeof itemSchema>;
export const inventoryChange = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), id: text.nullable(), item: itemSchema }),
  z.object({ action: z.literal("equip"), id: text, equipped: z.boolean() }),
  z.object({ action: z.literal("remove"), id: text }),
]);
