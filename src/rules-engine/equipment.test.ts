import test from "node:test";
import assert from "node:assert/strict";
import data from "../../prisma/data/l5r-4e-core/fr/equipment.json";
import { equipmentRows } from "../../prisma/data/l5r-4e-core/equipment";
import { equipmentSchema, itemSchema } from "./equipment-schema";
import {
  availableWeapons,
  startingArmorIndex,
  defense,
  equipmentList,
  weaponRolls,
  type Gear,
  type Situation,
} from "./equipment";
import { rollDice } from "./dice";

const catalog = equipmentSchema.array().parse(data);
const stats = (slug: string, rank: number) => ({
  attributes: { AGILITY: 2, STRENGTH: 3, REFLEXES: 3 },
  skills: [{ slug, rank, selectedEmphases: ["Katana"] }],
});
function get(slug: string) {
  const profile = catalog.find((c) => c.slug === slug)!;
  return equipmentList(
    [
      {
        id: slug,
        name: profile.name,
        equipmentId: profile.id,
        custom: null,
        equipped: true,
        notes: "",
        quantity: 1,
      },
    ],
    catalog,
  )[1];
}
function rolls(item: Gear, rank: number, context: Situation = {}, mode = 0) {
  const attack = item.attacks[mode];
  return weaponRolls(item, attack, stats(attack.skillSlug, rank), context);
}
test("catalogue bilingue et fiche vide, mains nues p. 140", () => {
  assert.equal(equipmentRows.length, 137);
  const [hands] = equipmentList([], catalog);
  assert.equal(hands.name, "Mains nues");
  assert.equal(rolls(hands, 0).attack?.explodeTens, false);
  assert.equal(rolls(hands, 3).attack?.notation, "5g2");
  assert.deepEqual(
    [1, 3, 5, 7].map((n) => rolls(hands, n).damage?.notation),
    ["3g1", "4g1", "4g1", "4g2"],
  );
});
test("Les attaques incluent les mains nues et toutes les armes, même non équipées", () => {
  const empty = equipmentList([], catalog);
  assert.deepEqual(
    availableWeapons(empty).map((item) => item.id),
    ["unarmed"],
  );
  const items = [
    ...empty,
    get("katana"),
    { ...get("wakizashi"), equipped: false },
    get("heavy-armor"),
  ];
  assert.deepEqual(
    availableWeapons(items).map((item) => item.id),
    ["unarmed", "katana", "wakizashi"],
  );
});

test("monture, armures et éventail, p. 142–143 et 198", () => {
  const active = [get("riding-armor"), get("war-fan")];
  const s = stats("war-fan", 7);
  assert.equal(defense(active, s, true, []).tn, 35);
  assert.equal(defense(active, s, false, []).tn, 27);
  assert.equal(defense(active, s, false, []).reduction, 4);
  assert.equal(defense([], s, false, []).tn, 20);
  assert.equal(rolls(get("katana"), 2, { armor: active[0] }).tn, 5);
  assert.equal(rolls(get("katana"), 2, { armor: active[0], mounted: true }).tn, 0);
});
test("arcs, munitions, Force et portée p. 199–200", () => {
  const bow = get("yumi"),
    arrow = get("willow-leaf").profile;
  assert.equal(rolls(bow, 2, { arrow }).damage?.notation, "5g2");
  assert.equal(rolls(bow, 2, { arrow, mounted: true }).tn, 10);
  assert.equal(rolls(bow, 2, { arrow, distance: 300 }).attack?.notation, "4g3");
  assert.equal(rolls(bow, 2, { arrow, distance: 501 }).attack, null);
  assert.equal(rolls(bow, 2, { arrow: get("rope-cutter").profile }).range, 125);
  assert.equal(rolls(bow, 5, { arrow }).range, 375);
  assert.equal(rolls(bow, 2).damage, null);
  assert.equal(rolls(get("dai-kyu"), 2, { arrow }).damage?.notation, "5g2");
});
test("profils alternatifs et exceptions p. 200–205", () => {
  assert.equal(rolls(get("lance"), 1).damage?.notation, "4g2");
  assert.equal(rolls(get("lance"), 1, { mounted: true, moved: true }).damage?.notation, "6g4");
  assert.equal(rolls(get("yari"), 1, {}, 1).damage?.notation, "4g2");
  assert.equal(rolls(get("shuriken"), 3).damage?.notation, "2g1");
  assert.equal(rolls(get("shuriken"), 5).damage?.explodeTens, true);
  assert.equal(rolls(get("tsubute"), 1).damage?.explodeTens, false);
  assert.equal(rolls(get("blowgun"), 1).fixed, 1);
  assert.equal(rolls(get("blowgun"), 7).damage?.notation, "2g1");
  assert.equal(rolls(get("kusarigama"), 1, {}, 1).damage?.notation, "3g1");
  assert.equal(rolls(get("sang-kauw"), 1, {}, 1).damage?.notation, "5g1");
  assert.equal(rolls(get("bo"), 2).multiplier, 2);
  assert.equal(rolls(get("bo"), 3).multiplier, undefined);
  assert.equal(rolls(get("naginata"), 5, { largeTarget: true }).damage?.notation, "7g2");
});
test("modificateurs, maîtrise, spécialisation, Vide et limite des dés", () => {
  const item = get("katana");
  item.custom = {
    description: "",
    effects: [
      { label: "Bonus", target: "attack", value: 2, conditional: false },
      { label: "Condition", target: "damageRolled", value: 2, conditional: true },
    ],
  };
  assert.equal(rolls(item, 7).damage?.notation, "7g2");
  assert.equal(rolls(item, 7, { selected: ["katana:1"] }).damage?.notation, "9g2");
  assert.equal(rolls(item, 10).attack?.notation, "10g3 + 2");
  assert.equal(rolls(item, 3).hasEmphasis, true);
  assert.equal(rolls(item, 3).attack?.rerollOnes, true);
  const other = rolls(get("wakizashi"), 3);
  assert.equal(other.hasEmphasis, false);
  assert.equal(other.attack?.rerollOnes, false);
  assert.ok(rolls(item, 1).voidDamage);
  assert.ok(!rolls(get("bo"), 1).voidDamage);
  const options = rolls(item, 7).damage!;
  const faces = [9, 10, 3];
  assert.equal(rollDice("1g1", options, () => faces.shift()!).total, 22);
  assert.ok(!itemSchema.safeParse({ ...item, quantity: -1 }).success);
});

test("Effets personnels conditionnels et automatiques sans double comptage", () => {
  const katana = get("katana"),
    armor = get("heavy-armor");
  const s = stats("kenjutsu", 1);
  armor.custom = {
    description: "",
    effects: [
      { label: "Garde", value: 2, target: "armor", conditional: true },
      { label: "Frappe", value: 3, target: "attack", conditional: false },
    ],
  };
  katana.custom = {
    description: "",
    effects: [{ label: "Coupe", value: 1, target: "attack", conditional: false }],
  };
  const inventory = [katana, armor];
  assert.equal(rolls(katana, 1, { inventory }).attack?.modifier, 4);
  assert.equal(defense(inventory, s, false, []).tn, 30);
  assert.equal(defense(inventory, s, false, ["heavy-armor:0"]).tn, 32);
  armor.equipped = false;
  assert.equal(rolls(katana, 1, { inventory }).attack?.modifier, 1);
  assert.equal(defense(inventory, s, false, ["heavy-armor:0"]).tn, 20);
});
test("Daisho existant, arme libre et profils sans valeurs exploitables", () => {
  const legacy = {
    name: "Daisho",
    quantity: 1,
    notes: "",
    id: "pair",
    equipmentId: null,
    equipped: false,
    custom: null,
  };
  const items = equipmentList([legacy], catalog);
  assert.deepEqual(
    items.map((i) => i.profile?.slug),
    ["unarmed", "katana", "wakizashi"],
  );
  const custom = equipmentList(
    [
      {
        ...legacy,
        name: "Sabre",
        custom: {
          weapon: {
            skillSlug: "kenjutsu",
            attribute: "AGILITY",
            rolled: 2,
            kept: 1,
            addStrength: true,
          },
          effects: [],
          description: "",
        },
      },
    ],
    catalog,
  )[1];
  assert.equal(rolls(custom, 1).damage?.notation, "5g1");
  assert.equal(weaponRolls(custom, custom.attacks[0], { attributes: {}, skills: [] }).damage, null);
  assert.equal(weaponRolls(custom, custom.attacks[0], { attributes: {}, skills: [] }).attack, null);
});

test("Défense et éventail se cumulent uniquement en posture appropriée, p. 84, 139, 143", () => {
  const defender = { ...stats("defense", 5), air: 2 };
  defender.skills.push(...stats("war-fan", 7).skills);
  const items = [get("war-fan")];
  assert.equal(defense(items, defender, false, []).tn, 23);
  assert.equal(defense(items, { ...defender, stance: "defense" }, false, []).tn, 33);
  const full = defense(
    items,
    { ...defender, stance: "fullDefense", fullDefenseRoll: 17 },
    false,
    [],
  );
  assert.equal(full.tn, 35);
  assert.deepEqual(full.defensePool, { rolled: 8, kept: 3 });
  assert.equal(full.simpleAction, false);
  assert.equal(full.canKeepDefense, true);
  assert.equal(defense([], stats("defense", 2), false, []).canKeepDefense, false);
  assert.equal(
    defense([], { ...stats("defense", 7), stance: "fullDefense" }, false, []).simpleAction,
    true,
  );
  assert.equal(
    defense([], { ...stats("defense", 4), air: 2, stance: "defense" }, false, []).tn,
    26,
  );
});

test("Assaut monté à partir d’Équitation 3, p. 84 et 140", () => {
  const sword = get("katana");
  for (const rank of [2, 3]) {
    const actor = { ...stats("horsemanship", rank), stance: "fullAttack" as const };
    actor.skills.push(...stats("kenjutsu", 3).skills);
    assert.equal(defense([], actor, false, []).fullAttackAllowed, true);
    assert.equal(defense([], actor, true, []).fullAttackAllowed, rank >= 3);
    assert.equal(defense([], actor, true, []).tn, rank === 3 ? 10 : 20);
    assert.equal(
      weaponRolls(sword, sword.attacks[0], actor, { mounted: true }).attack?.notation,
      rank === 3 ? "7g3" : "5g2",
    );
  }
});

test("Réduction de l’adversaire, premier round et lancer, p. 141–142", () => {
  const context = { targetReduction: 4, selected: ["firstRound"] };
  assert.equal(rolls(get("yari"), 3, context).reduction, 1);
  assert.equal(rolls(get("yari"), 3, context, 1).reduction, 4);
  assert.equal(rolls(get("yari"), 3, { targetReduction: 4 }).reduction, 4);
  assert.equal(rolls(get("tetsubo"), 2, context).reduction, 4);
  assert.equal(rolls(get("tetsubo"), 3, context).reduction, 2);
  assert.equal(rolls(get("tetsubo"), 3, { targetReduction: 1 }).reduction, 0);
});

test("Main non directrice, lutte, armes d’hast et bâtons", () => {
  for (const slug of ["war-fan", "tanto"]) {
    assert.equal(rolls(get(slug), 2, { selected: ["offHand"] }).attack?.modifier, -5);
    assert.equal(rolls(get(slug), 3, { selected: ["offHand"] }).attack?.modifier, 0);
  }
  assert.equal(rolls(equipmentList([], catalog)[0], 5).contexts[0].raise, true);
  assert.equal(rolls(get("kusarigama"), 2).grapple, false);
  assert.equal(rolls(get("kusarigama"), 3).grapple, true);
  assert.ok(rolls(get("bo"), 7).ready);
  assert.equal(
    rolls(get("nunchaku"), 7).damage!.pool.rolled,
    rolls(get("nunchaku"), 6).damage!.pool.rolled + 1,
  );
  assert.equal(
    rolls(get("naginata"), 5, { largeTarget: true }).damage!.pool.rolled,
    rolls(get("naginata"), 5).damage!.pool.rolled + 1,
  );
  assert.equal(rolls(get("tetsubo"), 7).damage?.explodeNines, true);
});

test("Création · seule la première armure reconnue est équipée", () => {
  const weapon = { profile: { category: "WEAPON" } };
  const armor = { profile: { category: "ARMOR" } };
  assert.equal(startingArmorIndex([weapon, {}]), -1);
  assert.equal(startingArmorIndex([armor]), 0);
  assert.equal(startingArmorIndex([weapon, {}, armor, armor]), 2);
});
