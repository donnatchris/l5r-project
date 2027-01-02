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
