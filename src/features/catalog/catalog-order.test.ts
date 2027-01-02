import profiles from "../../../prisma/data/l5r-4e-core/fr/equipment.json";
import { equipmentSchema, type Equipment } from "@/rules-engine/equipment-schema";
import { equipmentFacts } from "./equipment-details";
import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogRanks, filterCatalog } from "./catalog-order";

test("la recherche porte sur les caractéristiques renseignées et les devises", () => {
  const school = {
    name: "École de bushi Hida",
    facts: {
      Affiliation: "Clan du Crabe",
      "Bonus de trait": "+1 Constitution",
      "Honneur initial": "3,5",
    },
  };
  const clan = { name: "Clan du Crabe", facts: { Devise: "Nous sommes la Muraille." } };
  const options = [school, clan, { name: "Clan du Lièvre", facts: { Devise: null } }];
  assert.deepEqual(filterCatalog(options, "affiliation clan du crabe"), [school]);
  assert.deepEqual(filterCatalog(options, "constitution"), [school]);
  assert.deepEqual(filterCatalog(options, "3,5"), [school]);
  assert.deepEqual(filterCatalog(options, "muraille"), [clan]);
  assert.deepEqual(filterCatalog(options, "devise"), [clan]);
});

test("les onglets de type se combinent avec la recherche des avantages et désavantages", () => {
  const options = [
    { name: "Étiquette", subtype: "SOCIAL" },
    { name: "Mémoire", subtype: "MENTAL" },
    { name: "Allié", subtype: "SOCIAL" },
    { name: "Variable", subtype: "VARIES" },
  ] satisfies Parameters<typeof filterCatalog>[0];
  assert.deepEqual(filterCatalog(options, "", "SOCIAL"), [options[2], options[0]]);
  assert.deepEqual(filterCatalog(options, "etiquette", "SOCIAL"), [options[0]]);
  assert.deepEqual(filterCatalog(options, "memoire", "SOCIAL"), []);
  assert.deepEqual(filterCatalog(options, "", "VARIES"), [options[3]]);
  assert.equal(filterCatalog(options, "").length, options.length);
});

test("les rangs des techniques sont triés et se combinent avec la recherche par école", () => {
  const techniques = [
    { name: "A", rank: null },
    { name: "B", rank: 2, schoolName: "École Hida" },
    { name: "C", rank: 1, schoolName: "École Hida" },
    { name: "D", rank: 2, schoolName: "École Mirumoto" },
  ];
  assert.deepEqual(catalogRanks(techniques), [1, 2, null]);
  assert.deepEqual(catalogRanks([{ name: "Sort", masteryLevel: 1 }]), []);
  assert.deepEqual(filterCatalog(techniques, "ecole hida", 2), [techniques[1]]);
  assert.deepEqual(filterCatalog(techniques, "", "UNRANKED"), [techniques[0]]);
  assert.equal(filterCatalog(techniques, "").length, techniques.length);
});

test("les compétences se filtrent par catégorie et spécialisation, y compris sans accents", () => {
  const options = [
    { name: "Kenjutsu", category: "BUGEI", subtitle: "Agilité · Spécialisations — Katana" },
    { name: "Étiquette", category: "HIGH" },
    { name: "Commerce", category: "MERCHANT" },
    { name: "Discrétion", category: "LOW", subtitle: "Agilité" },
    { name: "Autre", category: null },
  ] satisfies Parameters<typeof filterCatalog>[0];
  assert.deepEqual(filterCatalog(options, "agilite", "LOW"), [options[3]]);
  assert.deepEqual(filterCatalog(options, "katana", "BUGEI"), [options[0]]);
  assert.deepEqual(filterCatalog(options, "etiquette", "HIGH"), [options[1]]);
  assert.deepEqual(filterCatalog(options, "", "MERCHANT"), [options[2]]);
  assert.deepEqual(filterCatalog(options, "katana", "HIGH"), []);
  assert.equal(filterCatalog(options, "").length, options.length);
});

test("l’équipement combine onglets et recherche par caractéristique", () => {
  const options = equipmentSchema
    .array()
    .parse(profiles)
    .map((p) => ({ name: p.name, category: p.category, facts: equipmentFacts(p, []) }));
  const names = (term: string, category: Equipment["category"]) =>
    filterCatalog(options, term, category).map((o) => o.name);
  assert.ok(names("3k2", "WEAPON").includes("Katana"));
  assert.deepEqual(names("3k2", "ARMOR"), []);
  assert.deepEqual(names("a cheval", "ARMOR"), ["Armure d’équitation"]);
  assert.deepEqual(names("60 fleches", "MISCELLANEOUS"), ["Carquois"]);
  assert.deepEqual(names("corde", "PACK"), ["Paquetage de voyage"]);
  assert.ok(names("2k2", "AMMUNITION").includes("Feuille de saule"));
  assert.equal(names("entretien", "MOUNT").length, 3);
});

test("les fiches distinguent les valeurs à pied, à cheval et après mouvement", () => {
  const equipment = equipmentSchema.array().parse(profiles);
  function facts(name: string) {
    const profile = equipment.find((item) => item.name === name);
    assert.ok(profile);
    return equipmentFacts(profile, []);
  }
  const armor = facts("Armure d’équitation");
  assert.equal(armor["ND d’armure"], "+4 à pied · +12 à cheval");
  assert.equal(armor.Réduction, "4");
  assert.match(
    facts("Lance").Mêlée,
    /1k2.*à cheval après un mouvement.*3k4.*\+10 à pied.*\+5 à cheval/i,
  );
  assert.match(facts("Dai-kyu").Tir, /ND d’attaque \+10 à pied/);
});
