import assert from "node:assert/strict";
import { test } from "node:test";

import { coreCatalog } from "../../../prisma/data/l5r-4e-core/catalog";
import { frenchCoreCatalog } from "../../../prisma/data/l5r-4e-core/fr/catalog";
import frenchSchools from "../../../prisma/data/l5r-4e-core/fr/schools.json";
import { Attribute, CharacterTraitKind, Ring, SchoolType } from "../../generated/prisma/enums";
import {
  evaluateCatalogPrerequisites,
  evaluateKataAccess,
  kataRequiredRingRank,
  evaluateStartingSpells,
  evaluateTraitChoices,
  evaluateTraitPrice,
  summarizeTraitExperience,
} from "./catalog-rules";
import { startingSpellsSchema } from "./catalog-schemas";

function trait(slug: string) {
  const found = coreCatalog.characterTraits.find((row) => row.slug === slug);
  assert.ok(found, slug);
  return found;
}

function startingSpells(slug: string) {
  const entry = coreCatalog.schools.find((row) => row.slug === slug)?.startingSpells;
  assert.ok(entry, slug);
  return entry;
}

const ordinaryCharacter = { affiliationSlugs: [], schoolTypes: [], choices: {} };
const shugenja = {
  effectiveRank: () => 1,
  selectedTraitSlugs: [],
  deficientRing: null,
};
const isawaChoices = {
  3: [
    { spellSlug: "blessed-wind", ring: Ring.AIR },
    { spellSlug: "cloak-of-night", ring: Ring.AIR },
    { spellSlug: "tempest-of-air", ring: Ring.AIR },
  ],
  4: [
    { spellSlug: "earths-touch", ring: Ring.EARTH },
    { spellSlug: "jade-strike", ring: Ring.EARTH },
  ],
  5: [{ spellSlug: "biting-steel", ring: Ring.FIRE }],
  6: [{ spellSlug: "path-to-inner-peace", ring: Ring.WATER }],
};

test("the three universal spells use four rings and the English and historical grants both resolve", () => {
  const sense = coreCatalog.spells.find(({ slug }) => slug === "sense");
  assert.deepEqual(sense?.rings, [Ring.AIR, Ring.EARTH, Ring.FIRE, Ring.WATER]);
  const result = evaluateStartingSpells(
    {
      text: "Sense",
      entries: [
        { kind: "SPELL", name: "Sensation", spellSlug: "sense" },
        { kind: "SPELL", name: "Sense" },
        { kind: "SPELL", name: "Sensation" },
      ],
    },
    coreCatalog.spells,
    {},
    shugenja,
  );
  assert.deepEqual(result, { granted: ["sense"], issues: [] });
});

test("the English and French school seeds carry the same structured spell allocations", () => {
  for (const school of frenchSchools) {
    if (!school.startingSpells) continue;
    const french = startingSpellsSchema.parse(school.startingSpells);
    const english = startingSpells(school.slug);
    const rules = (entry: (typeof french.entries)[number]) =>
      entry.kind === "SPELL" ? { kind: entry.kind, spellSlug: entry.spellSlug } : entry;
    assert.deepEqual(french.entries.map(rules), english.entries.map(rules), school.slug);
  }
});

test("the localized catalog preserves all spell, kata, and trait mechanics", () => {
  const displayFields = new Set([
    "name",
    "description",
    "range",
    "areaOfEffect",
    "duration",
    "raises",
    "castingTime",
    "label",
  ]);
  const mechanicalFields = (row: unknown) =>
    JSON.parse(JSON.stringify(row, (key, value) => (displayFields.has(key) ? undefined : value)));

  for (const collection of ["spells", "katas", "characterTraits"] as const) {
    const french = frenchCoreCatalog[collection];
    const english = coreCatalog[collection];
    assert.deepEqual(mechanicalFields(french), mechanicalFields(english), collection);
    for (const [index, row] of french.entries()) {
      assert.notEqual(row.description, english[index].description, row.slug);
    }
  }
  assert.deepEqual(frenchCoreCatalog.kataSchools, coreCatalog.kataSchools);
  assert.equal(frenchCoreCatalog.spells.find(({ slug }) => slug === "sense")?.name, "Sensation");
});

test("Isawa's four selected elements must be distinct and cannot duplicate universal grants", () => {
  const grants = startingSpells("isawa-shugenja-school");
  const valid = evaluateStartingSpells(grants, coreCatalog.spells, isawaChoices, shugenja);
  assert.deepEqual(valid.issues, []);
  assert.equal(valid.granted.length, 10);

  const repeated = evaluateStartingSpells(
    grants,
    coreCatalog.spells,
    {
      ...isawaChoices,
      5: [{ spellSlug: "sense", ring: Ring.AIR }],
      6: [{ spellSlug: "sense", ring: Ring.WATER }],
    },
    shugenja,
  );
  assert.deepEqual(
    repeated.issues.map(({ code }) => code),
    ["RING", "MISSING_GROUP"],
  );

  const duplicate = evaluateStartingSpells(
    grants,
    coreCatalog.spells,
    {
      ...isawaChoices,
      6: [{ spellSlug: "sense", ring: Ring.WATER }],
    },
    shugenja,
  );
  assert.deepEqual(duplicate.issues, [{ entryIndex: 6, code: "DUPLICATE_SPELL" }]);
});

test("Chuda must select mahō for the first two groups and respect the deficient element", () => {
  const grants = startingSpells("chuda-shugenja-school");
  const selected = {
    3: [
      { spellSlug: "blood-and-darkness", ring: Ring.AIR },
      { spellSlug: "inspire-fear", ring: Ring.AIR },
      { spellSlug: "legacy-of-the-dark-one", ring: Ring.AIR },
    ],
    4: [
      { spellSlug: "blood-rite", ring: Ring.EARTH },
      { spellSlug: "summon-undead-champion", ring: Ring.EARTH },
    ],
    5: [{ spellSlug: "biting-steel", ring: Ring.FIRE }],
  };
  assert.deepEqual(
    evaluateStartingSpells(grants, coreCatalog.spells, selected, {
      ...shugenja,
      deficientRing: Ring.WATER,
    }).issues,
    [],
  );
  const invalid = evaluateStartingSpells(
    grants,
    coreCatalog.spells,
    {
      ...selected,
      3: [{ spellSlug: "blessed-wind", ring: Ring.AIR }, ...selected[3].slice(1)],
    },
    { ...shugenja, deficientRing: Ring.EARTH },
  );
  assert.deepEqual(invalid.issues, [
    { entryIndex: 3, code: "TRADITION" },
    { entryIndex: 4, code: "RING" },
  ]);
});

test("free spell choices also apply mastery and the Void prerequisite", () => {
  const grants = startingSpells("isawa-shugenja-school");
  const result = evaluateStartingSpells(
    grants,
    coreCatalog.spells,
    {
      ...isawaChoices,
      5: [{ spellSlug: "beam-of-the-inferno", ring: Ring.FIRE }],
      6: [{ spellSlug: "boundless-sight", ring: Ring.VOID }],
    },
    shugenja,
  );
  assert.deepEqual(result.issues, [
    { entryIndex: 5, code: "MASTERY" },
    { entryIndex: 6, code: "PREREQUISITE" },
  ]);
});

test("a listed kata's same-clan access requires one additional ring rank without changing cost", () => {
  const kata = coreCatalog.katas.find(({ slug }) => slug === "breath-of-wind-style");
  assert.ok(kata);
  const links = coreCatalog.kataSchools.filter(({ kataId }) => kataId === kata.id);
  const listedSchoolIds = links.map(({ schoolId }) => schoolId);
  const list = { ...kata, listedSchoolIds, listedClanIds: ["crane", "scorpion"] };
  const bushi = {
    schoolId: listedSchoolIds[0],
    schoolTypes: [SchoolType.BUSHI],
    schoolClanId: "crane",
    rings: { AIR: 3, EARTH: 2, FIRE: 2, WATER: 2, VOID: 2 },
  };
  assert.deepEqual(evaluateKataAccess(list, bushi), { status: "ELIGIBLE", cost: 3 });
  const other = { ...bushi, schoolId: "another-school" };
  assert.equal(kataRequiredRingRank(list, bushi.schoolId), 3);
  assert.equal(kataRequiredRingRank(list, other.schoolId), 4);
  assert.equal(evaluateKataAccess(list, other).status, "INELIGIBLE");
  const higherRing = { ...other, rings: { ...other.rings, AIR: 4 } };
  assert.deepEqual(evaluateKataAccess(list, higherRing), { status: "ELIGIBLE", cost: 3 });
  assert.equal(
    evaluateKataAccess(list, { ...higherRing, schoolClanId: undefined }).status,
    "REVIEW",
  );
  assert.equal(
    evaluateKataAccess(list, { ...higherRing, schoolClanId: "crab" }).status,
    "INELIGIBLE",
  );
  assert.equal(
    evaluateKataAccess(list, { ...higherRing, schoolTypes: [SchoolType.SHUGENJA] }).status,
    "INELIGIBLE",
  );
});

test("variable trait prices preserve discrete tiers, independent options, and numeric rank", () => {
  assert.deepEqual(
    evaluateTraitPrice(trait("allies"), {
      ...ordinaryCharacter,
      affiliationSlugs: ["crane-clan"],
      choices: { influence: "major", devotion: "medium" },
    }),
    { status: "PRICED", points: 5 },
  );
  const crab = { ...ordinaryCharacter, affiliationSlugs: ["crab-clan"] };
  assert.deepEqual(
    evaluateTraitPrice(trait("antisocial"), {
      ...crab,
      choices: { tier: "4" },
    }),
    { status: "PRICED", points: 5 },
  );
  assert.deepEqual(
    evaluateTraitPrice(trait("antisocial"), {
      ...crab,
      choices: { tier: "3" },
    }),
    { status: "INVALID" },
  );
  assert.deepEqual(
    evaluateTraitPrice(trait("unlucky"), {
      ...ordinaryCharacter,
      choices: { rank: 3 },
    }),
    { status: "PRICED", points: 6 },
  );
  assert.deepEqual(
    evaluateTraitPrice(trait("blackmailed"), {
      ...ordinaryCharacter,
      statusRank: 1.5,
    }),
    { status: "REVIEW" },
  );
  assert.deepEqual(evaluateTraitPrice(trait("dependant"), ordinaryCharacter), {
    status: "INVALID",
  });
});

test("trait choices preserve repeatability, restrictions, and a distinct attribute selection", () => {
  const court = trait("darling-of-the-court");
  const choice = { court: "Kyuden Bayushi" };
  assert.equal(evaluateTraitChoices(court.choices, choice, {}), "ELIGIBLE");
  assert.equal(
    evaluateTraitChoices(court.choices, choice, { previousChoices: [choice] }),
    "INELIGIBLE",
  );
  assert.equal(
    evaluateTraitChoices(trait("elemental-blessing").choices, { ring: Ring.VOID }, {}),
    "INELIGIBLE",
  );
  assert.equal(
    evaluateTraitChoices(trait("weakness").choices, { attribute: Attribute.WILLPOWER }, {}),
    "ELIGIBLE",
  );
  assert.equal(
    evaluateCatalogPrerequisites(trait("small").prerequisites, { selectedTraitSlugs: ["large"] }),
    "INELIGIBLE",
  );
});

test("the limit on disadvantage XP applies to the award, separately from advantage spending", () => {
  assert.deepEqual(
    summarizeTraitExperience([
      { kind: CharacterTraitKind.ADVANTAGE, points: 4 },
      { kind: CharacterTraitKind.DISADVANTAGE, points: 6 },
      { kind: CharacterTraitKind.DISADVANTAGE, points: 6 },
    ]),
    { spent: 4, disadvantageValue: 12, awarded: 10 },
  );
});

test("les huit coûts variables suivent les options du livre de base", () => {
  const cases = [
    ["blackmail", { "target-status-rank": 7 }, [], undefined, 7],
    ["blackmail", { "target-status-rank": 7 }, ["scorpion-clan"], undefined, 6],
    ["blackmail", { "target-status-rank": 1 }, ["scorpion-clan"], undefined, 1],
    ["gentry", { holding: "village" }, [], undefined, 8],
    ["gentry", { holding: "province" }, [], undefined, 30],
    ["sacred-weapon", { weapon: "twin-sister-blades" }, ["dragon-clan"], undefined, 3],
    ["sacred-weapon", { weapon: "kaiu-blade" }, ["crab-clan"], undefined, 6],
    ["servant", { "servant-type": "scribe" }, [], undefined, 5],
    [
      "servant",
      { "servant-type": "scribe", "additional-training": 2 },
      ["phoenix-clan"],
      undefined,
      9,
    ],
    ["seven-fortunes-blessing", { fortune: "bishamon" }, [], undefined, 5],
    ["seven-fortunes-blessing", { fortune: "bishamon" }, ["lion-clan"], undefined, 4],
    ["seven-fortunes-blessing", { fortune: "hotei" }, [], undefined, 4],
    ["bad-fortune", { misfortune: "evil-eye" }, [], undefined, 3],
    ["bad-fortune", { misfortune: "moto-curse" }, ["unicorn-clan"], undefined, 4],
    ["bad-fortune", { misfortune: "yogo-curse" }, ["scorpion-clan"], "yogo-scorpion", 4],
    ["dependant", { dependency: "2-points" }, [], undefined, 2],
    ["dependant", { dependency: "6-points" }, [], undefined, 6],
    ["sworn-enemy", { enmity: "kharmic", "higher-insight-ranks": 2 }, [], undefined, 7],
  ] as const;
  for (const [slug, choices, affiliationSlugs, familyProfileSlug, points] of cases) {
    assert.deepEqual(
      evaluateTraitPrice(trait(slug), {
        ...ordinaryCharacter,
        choices,
        affiliationSlugs,
        familyProfileSlug,
      }),
      { status: "PRICED", points },
      slug,
    );
  }
});

test("les coûts rejetent les valeurs falsifiées et les variantes hors clan ou famille", () => {
  const cases = [
    ["blackmail", { "target-status-rank": 11 }, []],
    ["blackmail", { "target-status-rank": "3" }, []],
    ["gentry", { holding: "16-xp" }, []],
    ["sacred-weapon", { weapon: "kakita-blade" }, ["crab-clan"]],
    ["servant", { "servant-type": "scribe", "additional-training": -1 }, ["phoenix-clan"]],
    ["sworn-enemy", { enmity: "kharmic", "higher-insight-ranks": 0.5 }, []],
    ["bad-fortune", { misfortune: "moto-curse" }, ["crab-clan"]],
    ["bad-fortune", { misfortune: "yogo-curse" }, ["scorpion-clan"]],
    ["dependant", { dependency: "10-points" }, []],
  ] as const;
  for (const [slug, choices, affiliationSlugs] of cases) {
    assert.deepEqual(
      evaluateTraitPrice(trait(slug), {
        ...ordinaryCharacter,
        choices,
        affiliationSlugs,
      }),
      { status: "INVALID" },
      slug,
    );
  }
});

test("Fukurokujin demande une Connaissance et un malheur personnalisé doit être précisé", () => {
  const blessing = trait("seven-fortunes-blessing").choices;
  const context = {
    skillSlugs: ["theology", "commerce"],
    skillGroups: { theology: "LORE", commerce: null },
  } as const;
  assert.equal(evaluateTraitChoices(blessing, { fortune: "hotei" }, context), "ELIGIBLE");
  assert.equal(evaluateTraitChoices(blessing, { fortune: "fukurokujin" }, context), "INELIGIBLE");
  assert.equal(
    evaluateTraitChoices(blessing, { fortune: "fukurokujin", "lore-skill": "commerce" }, context),
    "INELIGIBLE",
  );
  assert.equal(
    evaluateTraitChoices(blessing, { fortune: "fukurokujin", "lore-skill": "theology" }, context),
    "ELIGIBLE",
  );
  const fortune = trait("bad-fortune").choices;
  assert.equal(evaluateTraitChoices(fortune, { misfortune: "other" }, {}), "INELIGIBLE");
  assert.equal(
    evaluateTraitChoices(
      fortune,
      { misfortune: "other", "misfortune-detail": "Malheur convenu" },
      {},
    ),
    "ELIGIBLE",
  );
});

test("les choix incomplets conservent les sorts accordés et valident chaque sort sélectionné", () => {
  const grants = startingSpells("isawa-shugenja-school");
  const partial = { 3: isawaChoices[3].slice(0, 1), 4: isawaChoices[4].slice(0, 1) };
  const result = evaluateStartingSpells(grants, coreCatalog.spells, partial, shugenja, true);
  assert.deepEqual(result.issues, []);
  assert.equal(result.granted.length, 5);
  assert.ok(result.granted.includes("sense"));
  assert.ok(result.granted.includes("blessed-wind"));
  assert.ok(evaluateStartingSpells(grants, coreCatalog.spells, partial, shugenja).issues.length);

  const invalid = evaluateStartingSpells(
    grants,
    coreCatalog.spells,
    {
      3: [{ spellSlug: "sense", ring: Ring.AIR }],
      4: isawaChoices[3],
      6: isawaChoices[6],
    },
    shugenja,
    true,
  );
  assert.deepEqual(invalid.issues, [
    { entryIndex: 3, code: "DUPLICATE_SPELL" },
    { entryIndex: 4, code: "CHOICE_COUNT" },
    { entryIndex: 6, code: "MISSING_GROUP" },
  ]);
});
