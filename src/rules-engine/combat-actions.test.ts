import traits from "../../prisma/data/l5r-4e-core/fr/character-traits.json";
import { test } from "node:test";
import assert from "node:assert/strict";
import profiles from "../../prisma/data/l5r-4e-core/combat-actions.json";
import equipment from "../../prisma/data/l5r-4e-core/fr/equipment.json";
import spells from "../../prisma/data/l5r-4e-core/fr/spells.json";
import {
  actionDamage,
  perceptionBonus,
  selectEffect,
  spellCombatBonuses,
  tailAttack,
  combatActionSchema,
  summonedWeapon,
  type CombatTraining,
} from "./combat-actions";
import { coreCombatActions } from "./core-combat";
import { equipmentList, weaponRolls, type CombatStats } from "./equipment";
import { equipmentSchema } from "./equipment-schema";
import { rollDice } from "./dice";

const catalog = equipmentSchema.array().parse(equipment);
const id = (slug: string) => "l5r-4e-core-" + slug;
function training(...slugs: string[]): CombatTraining {
  return {
    actions: coreCombatActions(slugs.map(id)),
    rings: { FIRE: 4, AIR: 3, EARTH: 2, VOID: 2 },
    insight: 3,
    tattooRank: 2,
    honor: 5,
    schoolRanks: {},
    castingRank: 3,
    activeTattoos: [],
  };
}
function weapon(slug: string) {
  const p = catalog.find((c) => c.slug === slug)!;
  return equipmentList(
    [
      {
        id: slug,
        name: p.name,
        equipmentId: p.id,
        quantity: 1,
        notes: "",
        equipped: true,
        custom: null,
      },
    ],
    catalog,
  )[1];
}
const stats: CombatStats = {
  attributes: { STRENGTH: 3, AGILITY: 4, REFLEXES: 2 },
  skills: [],
  stance: "attack",
};
function direct(slug: string) {
  const [a] = training(slug).actions;
  assert.ok(a && !("target" in a));
  return a;
}
test("Catalogue du Livre de base · sources uniques, pages vérifiées, pas de rapprochement par nom", () => {
  const rows = coreCombatActions(
    profiles.map((p) => p.id),
    profiles.flatMap((p) =>
      p.choice ? [{ id: p.id, choices: { [p.choice.key]: p.choice.value } }] : [],
    ),
  );
  assert.equal(
    coreCombatActions(
      [id("trait-touch-of-the-spirit-realms")],
      [{ id: id("trait-touch-of-the-spirit-realms"), choices: { realm: "yomi" } }],
    ).length,
    0,
  );
  assert.equal(rows.length, profiles.length);
  assert.equal(new Set(rows.map((a) => a.id)).size, rows.length);
  for (const a of rows) {
    assert.ok(a.description && a.page && a.book);
    if (a.kind === "spell") assert.equal(spells.find((s) => s.id === a.id)?.rings.length, 1);
  }
  assert.deepEqual(
    coreCombatActions([
      "Tempête d’Air",
      id("kiho-as-the-breakers"),
      id("kiho-void-fist"),
      id("spell-path-to-inner-peace"),
    ]),
    [],
  );
  assert.equal(training("trait-hands-of-stone", "trait-hands-of-stone").actions.length, 1);
  assert.equal(combatActionSchema.safeParse({ ...profiles[0], page: 0 }).success, false);
  assert.equal(
    combatActionSchema.safeParse({ kind: "spell", id: "x", page: 1, damage: [1, 2] }).success,
    false,
  );
  assert.equal(
    combatActionSchema.safeParse({ kind: "variant", id: "x", page: 1, target: "unknown" }).success,
    false,
  );
});
test("Hida p. 106 · Coup dévastateur se cumule avec la maîtrise et ne passe pas au katana", () => {
  const blow = "hida-bushi-school-devastating-blow";
  const s = {
    ...stats,
    training: training(blow, "hida-bushi-school-the-way-of-the-crab"),
    skills: [{ slug: "heavy-weapons", rank: 3, selectedEmphases: [] }],
  };
  const heavy = weapon("tetsubo");
  const katana = weapon("katana");
  const normal = weaponRolls(heavy, heavy.attacks[0], s, { targetReduction: 8 });
  assert.equal(
    normal.action.effects.find((e) => e.id === id(blow))?.frequency,
    "1 fois par rencontre",
  );
  assert.equal(normal.reduction, 6);
  assert.equal(
    normal.damage?.pool.rolled,
    weaponRolls(heavy, heavy.attacks[0], stats).damage!.pool.rolled + 1,
  );
  const context = { selected: [id(blow)], targetReduction: 5 };
  assert.equal(weaponRolls(heavy, heavy.attacks[0], s, context).reduction, 0);
  const other = weaponRolls(katana, katana.attacks[0], s, context);
  assert.equal(other.action.effects.length, 0);
  assert.equal(other.reduction, 5);
});
test("Mains de pierre p. 150, Brasier et Corps de pierre p. 115 · dégâts à mains nues", () => {
  const hands = weapon("unarmed");
  const t = training(
    "trait-hands-of-stone",
    "tattoo-blaze",
    "togashi-tattooed-order-body-of-stone",
  );
  const s = { ...stats, training: t };
  const normal = weaponRolls(hands, hands.attacks[0], s);
  assert.equal(normal.damage?.notation, "4g3");
  assert.equal(normal.attack?.notation, "5g5");
  t.activeTattoos = [id("tattoo-blaze")];
  assert.equal(weaponRolls(hands, hands.attacks[0], s).damage?.notation, "4g3 + 6");
  assert.equal(
    weaponRolls(hands, hands.attacks[0], s, { taintDice: 2 }).damage?.notation,
    "6g3 + 6",
  );
  const katana = weapon("katana");
  assert.deepEqual(
    weaponRolls(katana, katana.attacks[0], s).damage,
    weaponRolls(katana, katana.attacks[0], stats).damage,
  );
});
test("Katas p. 259–260 · substitution et restriction de posture", () => {
  const heavy = weapon("tetsubo");
  const t = training(
    "kata-strength-in-arms-style",
    "kata-striking-as-fire",
    "kata-disappearing-world-style",
  );
  const selected = t.actions.map((a) => a.id);
  const base = weaponRolls(heavy, heavy.attacks[0], stats);
  const result = weaponRolls(
    heavy,
    heavy.attacks[0],
    { ...stats, training: t },
    { selected: [id("kata-strength-in-arms-style")] },
  );
  assert.equal(result.attack?.notation, "3g3");
  assert.equal(result.action.effects.length, 2);
  const next = weaponRolls(
    heavy,
    heavy.attacks[0],
    { ...stats, training: t },
    { selected: [id("kata-disappearing-world-style")] },
  );
  assert.equal(next.damage?.pool.rolled, base.damage!.pool.rolled + 1);
  assert.equal(
    weaponRolls(
      heavy,
      heavy.attacks[0],
      { ...stats, training: t, stance: "fullAttack" },
      { selected: selected.filter((x) => x.endsWith("fire")) },
    ).attack?.modifier,
    4,
  );
});
test("Sorts, kihos et pouvoirs · jets fixes, anneaux, variantes et conditions", () => {
  const t = training("kuni-shugenja-school-gaze-into-shadow");
  const tempest = direct("spell-tempest-of-air");
  assert.equal(actionDamage(tempest, t)?.notation, "1g1");
  assert.equal(actionDamage(tempest, t, "", 0, [t.actions[0].id])?.notation, "2g2");
  assert.equal(actionDamage(direct("spell-slayers-knives"), t)?.notation, "5g3");
  assert.equal(actionDamage(direct("spell-earth-becomes-sky"), t, "", 4)?.notation, "1g1");
  assert.equal(actionDamage(direct("spell-fury-of-osano-wo"), t, "Orage modéré")?.notation, "6g2");
  assert.equal(actionDamage(direct("spell-ward-of-purity"), t)?.fixed, 7);
  assert.equal(actionDamage(direct("spell-beam-of-the-inferno"), t)?.notation, "10g10");
  assert.equal(actionDamage(direct("kiho-falling-star-strike"), t)?.notation, "4g4");
  assert.equal(actionDamage(direct("kiho-way-of-the-earth"), t)?.fixed, 2);
  assert.equal(actionDamage(direct("tattoo-dragon"), t)?.notation, "4g4");
  const bolt = direct("storm-riders-strength-of-suitengu");
  assert.equal(actionDamage(bolt, t, "", 1)?.notation, "3g3");
  t.schoolRanks[id("storm-riders")] = 1;
  assert.equal(actionDamage(bolt, t, "", 2)?.notation, "4g3");
  assert.equal(actionDamage(direct("spell-void-strike"), { ...t, rings: {} }), null);
});
test("Katana de Feu p. 181 · rang d’école sans inventer des maîtrises de Kenjutsu", () => {
  const a = direct("spell-katana-of-fire");
  assert.ok("weapon" in a);
  const katana = summonedWeapon(a, catalog)!;
  const result = weaponRolls(
    katana,
    katana.attacks[0],
    { ...stats, training: training() },
    { summoned: true, selected: ["schoolRank"] },
  );
  assert.equal(result.attack?.notation, "7g4");
  assert.equal(result.damage?.notation, "5g2");
});
test("Lame affamée p. 184 · un seul 8 ou 9 par dé, même avec la maîtrise", () => {
  const faces = [8, 10, 9, 9, 8];
  const result = rollDice(
    "2g2",
    { explodeTens: true, explodeNines: true, hungryBlade: true, rerollOnes: false },
    () => faces.shift()!,
  );
  assert.deepEqual(
    result.kept.map((d) => d.faces),
    [
      [8, 10, 9],
      [9, 8],
    ],
  );
});

test("Tsuruchi p. 122 · le Vol et l’Œil sont incompatibles, même avec une sélection obsolète", () => {
  const flight = "tsuruchi-archer-school-flight-of-no-mind";
  const eye = "tsuruchi-archer-school-tsuruchis-eye";
  const t = training(flight, eye);
  const bow = weapon("yumi");
  const arrow = catalog.find((c) => c.slug === "willow-leaf");
  const shoot = (...options: string[]) =>
    weaponRolls(
      bow,
      bow.attacks[0],
      { ...stats, training: t },
      { arrow, selected: options.map(id) },
    );
  assert.equal(shoot(flight).multiplier, 0);
  assert.equal(shoot(eye).attack?.notation, "6g3");
  assert.equal(shoot(flight, eye).attack?.notation, shoot(flight).attack?.notation);
});
test("Tempête d’Air p. 167, Regard dans l’ombre p. 107 et Queue du Dragon de Feu p. 183", () => {
  const t = training("kuni-shugenja-school-gaze-into-shadow");
  assert.equal(spellCombatBonuses(t.actions, ["jade"]).freeRaise, true);
  assert.equal(spellCombatBonuses(t.actions, ["thunder"]).contexts[0].rolled, 1);
  assert.equal(tailAttack(4, 4)?.notation, "10g5");
  assert.equal(tailAttack(4, undefined), null);
  const hurricane = direct("spell-wrath-of-kaze-no-kami-hurricane");
  assert.match(hurricane.frequency ?? "", /mois.*zone/);
});

test("Grande taille p. 151 · taille Grande et mode mêlée requis", () => {
  const t = training("trait-large");
  assert.match(t.actions[0].description, /\+1g0/);
  for (const [slug, mode, bonus] of [
    ["no-dachi", 0, 1],
    ["tetsubo", 0, 1],
    ["yari", 0, 1],
    ["yari", 1, 0],
    ["katana", 0, 0],
    ["unarmed", 0, 0],
    ["yumi", 0, 0],
  ] as const) {
    const gear = weapon(slug);
    const context = { arrow: catalog.find((c) => c.slug === "willow-leaf") };
    const before = weaponRolls(gear, gear.attacks[mode], stats, context);
    const after = weaponRolls(gear, gear.attacks[mode], { ...stats, training: t }, context);
    assert.ok(before.damage && after.damage);
    assert.equal(after.damage.pool.rolled, before.damage.pool.rolled + bonus, slug);
    assert.equal(after.damage.pool.kept, before.damage.pool.kept);
    assert.deepEqual(after.attack, before.attack);
  }
});
test("Défendre jusqu’à la mort p. 252 · même demi-rang en attaque et Perception", () => {
  const t = training("empress-guard-to-defend-unto-death");
  const katana = weapon("katana");
  for (const [honor, bonus] of [
    [4, 2],
    [5, 3],
    [7, 4],
    [9, 5],
  ]) {
    const training = { ...t, honor };
    const roll = weaponRolls(katana, katana.attacks[0], { ...stats, training });
    assert.equal(roll.attack?.modifier, bonus);
    assert.equal(roll.damage?.modifier, 0);
    assert.equal(perceptionBonus(training), bonus);
  }
  assert.equal(perceptionBonus(training()), 0);
});
test("Frapper depuis les ténèbres p. 129 · embuscade ou état, jamais les deux", () => {
  const t = training("shosuro-infiltrator-school-strike-from-darkness");
  const [e] = t.actions;
  assert.ok("target" in e && e.schoolId);
  const katana = weapon("katana");
  function attack(selected: string[]) {
    return weaponRolls(katana, katana.attacks[0], { ...stats, training: t }, { selected }).attack
      ?.pool.rolled;
  }
  t.schoolRanks[e.schoolId] = 3;
  assert.equal(attack([]), 4);
  assert.equal(attack([e.id]), 7);
  const condition = [e.id, e.id + ":alternate"];
  assert.equal(attack(condition), 6);
  assert.equal(attack(selectEffect(e, [e], condition, e.id, true)), 7);
  t.schoolRanks[e.schoolId] = 4;
  assert.equal(attack(condition), 6);
});
test("Nul souffle pur p. 273 · Air de la cible, +1g0 par Augmentation de dégâts", () => {
  const spell = direct("spell-no-pure-breaths");
  const t = training();
  assert.equal(actionDamage(spell, t), null);
  for (const air of [2, 3, 4]) {
    assert.equal(actionDamage(spell, t, "", air)?.notation, air + "g" + air);
    assert.equal(actionDamage(spell, t, "", air, [], 1)?.notation, air + 1 + "g" + air);
  }
  assert.equal(actionDamage(spell, t, "", 2.5), null);
});

test("Les textes rectifiés du seed français sont repris tels quels dans Combat", () => {
  const cases = [
    ["beam-of-the-inferno", /10g10 Blessures/],
    ["touch-the-emptiness", /subit 1g1 dégâts.*Hébété/],
    [
      "no-pure-breaths",
      /lancez et gardez autant de dés que le rang de l’Anneau d’Air de la victime/,
    ],
  ] as const;
  for (const [slug, pattern] of cases) {
    const row = spells.find((s) => s.slug === slug)!;
    assert.match(row.description, pattern);
    const combat = direct("spell-" + slug);
    assert.ok(combat.description.endsWith(row.description));
    assert.ok(combat.description.includes(row.raises));
    if (slug === "no-pure-breaths") assert.match(row.raises, /^Dégâts \(\+1g0 par Augmentation\)/);
  }
  const large = traits.find((t) => t.slug === "large")!;
  assert.match(large.description, /\+1g0 aux jets de dégâts des armes de mêlée de grande taille/);
  assert.equal(coreCombatActions([large.id])[0].description, large.description);
});
