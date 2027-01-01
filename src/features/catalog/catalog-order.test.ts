import assert from "node:assert/strict";
import { test } from "node:test";
import { filterCatalog } from "./catalog-order";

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
