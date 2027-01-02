import equipmentData from "../../../prisma/data/l5r-4e-core/fr/equipment.json";
import { equipmentSchema } from "../equipment-schema";
import assert from "node:assert/strict";
import { test } from "node:test";

import { frenchCoreCatalog } from "../../../prisma/data/l5r-4e-core/fr/catalog";
import type { CreationCatalog, OriginCatalog, SkillOption } from "./character-catalog";
import {
  addStartingSpellChoices,
  equipmentOptions,
  eligibleSpells,
  evaluateCreation,
  evaluateStartingSpellChoices,
  remainingStartingSpellChoices,
} from "./character-rules";
import { draftSchema, emptyDraft, type CharacterDraft } from "./character-schema";
import { eligibleSchools, evaluateOrigin } from "./origin-rules";

const source = { sourcebook: "L5R 4e", page: 99 };
const origins: OriginCatalog = {
  affiliations: [
    { id: "crab", slug: "crab-clan", name: "Crabe", kind: "MAJOR_CLAN" },
    { id: "phoenix", slug: "phoenix-clan", name: "Phénix", kind: "MAJOR_CLAN" },
    { id: "ronin", slug: "ronin", name: "Rônin", kind: "INDEPENDENT" },
  ],
  families: [
    {
      id: "hida",
      slug: "hida",
      name: "Hida",
      affiliationId: "crab",
      bonus: "STRENGTH",
      from: null,
      until: null,
      review: false,
      source,
    },
  ],
  schools: [
    {
      id: "bushi",
      slug: "bushi",
      name: "Bushi",
      types: ["BUSHI"],
      category: "BASIC",
      roninEntry: false,
      source,
      links: [
        {
          affiliationId: "crab",
          kind: "LISTED",
          from: null,
          until: null,
          familyIds: ["hida"],
          source,
        },
      ],
    },
    {
      id: "kuni-shugenja-school",
      slug: "kuni-shugenja-school",
      name: "École de shugenja Kuni",
      types: ["SHUGENJA"],
      category: "BASIC",
      roninEntry: false,
      source,
      links: [
        {
          affiliationId: "crab",
          kind: "LISTED",
          from: null,
          until: null,
          familyIds: ["kuni"],
          source,
        },
      ],
    },
    {
      id: "shugenja",
      slug: "shugenja",
      name: "Shugenja",
      types: ["SHUGENJA"],
      category: "BASIC",
      roninEntry: false,
      source,
      links: [
        {
          affiliationId: "phoenix",
          kind: "LISTED",
          from: null,
          until: null,
          familyIds: [],
          source,
        },
      ],
    },
    {
      id: "historical",
      slug: "historical",
      name: "École historique",
      types: ["BUSHI"],
      category: "BASIC",
      roninEntry: false,
      source,
      links: [
        {
          affiliationId: "crab",
          kind: "HISTORICAL_REUSE",
          from: 1170,
          until: null,
          familyIds: ["hida"],
          source,
        },
      ],
    },
    {
      id: "ronin-way",
      slug: "ronin-way",
      name: "Voie de rônin",
      types: ["BUSHI"],
      category: "ALTERNATE_PATH",
      roninEntry: true,
      source,
      links: [],
    },
  ],
  differentSchool: {
    id: "different-school",
    slug: "different-school",
    name: "École différente",
    source,
  },
};

const skill: SkillOption = {
  id: "kenjutsu",
  slug: "kenjutsu",
  name: "Kenjutsu",
  category: "BUGEI",
  group: null,
  lowUse: false,
  emphases: [{ id: "katana", name: "Katana" }],
  masteries: [],
};

const catalog: CreationCatalog = {
  equipmentProfiles: equipmentSchema.array().parse(equipmentData),
  school: {
    id: "bushi",
    slug: "bushi",
    name: "Bushi",
    types: ["BUSHI"],
    bonus: "STAMINA",
    honor: 3.5,
    affiliationIds: ["crab"],
    source,
    affinity: null,
    deficiency: null,
    affinityChoice: null,
    additionalReview: false,
    prerequisitesReview: false,
    skillChoices: [],
    grants: [{ position: 0, skillId: skill.id, rank: 1, emphasisId: null }],
    requirements: [],
    criteria: [],
    equipment: { items: [], currency: {} },
    techniques: [{ id: "tech", name: "Technique", description: "", source }],
  },
  skills: [skill],
  spells: [],
  katas: [],
  traits: [
    {
      id: "social",
      slug: "social-disadvantage",
      name: "Désavantage social",
      kind: "DISADVANTAGE",
      basePoints: 3,
      description: "",
      source,
    },
    {
      ...origins.differentSchool!,
      kind: "ADVANTAGE",
      basePoints: 5,
      description: "",
      prerequisites: { manual: true },
    },
  ],
};

const standard: CharacterDraft = {
  ...emptyDraft,
  name: "Hida Ren",
  affiliationId: "crab",
  familyProfileId: "hida",
  schoolId: "bushi",
};

test("un Hida peut choisir l’école de shugenja Kuni sans dérogation", () => {
  assert.deepEqual(
    eligibleSchools(origins, standard).map(({ id }) => id),
    ["bushi", "kuni-shugenja-school"],
  );
  const result = evaluateOrigin(origins, { ...standard, schoolId: "kuni-shugenja-school" });
  assert.deepEqual(result.issues, []);
  assert.equal(result.agreementKey, "");
  assert.equal(result.family?.id, "hida");
  assert.equal(result.school?.id, "kuni-shugenja-school");
});

test("une école d’un autre clan requiert la branche École différente", () => {
  const outside = {
    ...standard,
    schoolId: "shugenja",
    schoolException: "DIFFERENT_SCHOOL",
  } as const;
  assert.deepEqual(
    eligibleSchools(origins, outside).map(({ id }) => id),
    ["shugenja"],
  );
  const result = evaluateOrigin(origins, outside);
  assert.deepEqual(result.issues, []);
  assert.equal(result.agreementKey, "");
  assert.equal(result.family?.id, "hida");
  assert.ok(evaluateOrigin(origins, { ...outside, schoolException: "" }).issues.length);
});

test("l’accord historique reste lié à l’année et à l’école", () => {
  const historical = {
    ...standard,
    schoolId: "historical",
    schoolException: "HISTORICAL",
    settingYear: "1170",
  } as const;
  const result = evaluateOrigin(origins, historical);
  assert.deepEqual(result.issues, []);
  assert.notEqual(result.agreementKey, "");
  assert.notEqual(
    result.agreementKey,
    evaluateOrigin(origins, { ...historical, settingYear: "1171" }).agreementKey,
  );
  assert.ok(evaluateOrigin(origins, { ...historical, settingYear: "1169" }).issues.length);
});

test("les vrais rônins résolvent l’origine sans profil familial", () => {
  const without = {
    ...emptyDraft,
    name: "Ren",
    affiliationId: "ronin",
    path: "RONIN_WITHOUT_SCHOOL",
    equipment: { "0": "Armure d’ashigaru" },
    trainingKey: "ronin-without-school",
  } as const;
  const result = evaluateCreation(origins, { ...catalog, school: null }, without);
  assert.deepEqual(result.issues, []);
  assert.equal(result.initialBudget, 65);
  assert.equal(result.honor, 3.5);
  assert.equal(result.status, 0);
  assert.equal(result.disadvantageCredit, 3);
  assert.deepEqual(result.traitSlugs, ["social-disadvantage"]);
  assert.ok(evaluateOrigin(origins, { ...without, schoolId: "bushi" }).issues.length);
  assert.deepEqual(
    evaluateOrigin(origins, { ...without, path: "RONIN_PATH", schoolId: "ronin-way" }).issues,
    [],
  );
});

test("la création calcule les coûts depuis les rangs accordés", () => {
  const result = evaluateCreation(origins, catalog, {
    ...standard,
    attributes: { STAMINA: 4, VOID: 3 },
    skills: [{ skillId: "kenjutsu", rank: 3 }],
    emphases: [{ skillId: "kenjutsu", emphasisId: "katana" }],
  });
  assert.deepEqual(result.issues, ["Le budget d’expérience est dépassé de 1 point."]);
  assert.equal(result.initialBudget, 40);
  assert.equal(result.spent, 16 + 18 + 2 + 3 + 2);
  assert.deepEqual(result.skillPurchases, [
    { skillId: "kenjutsu", fromRank: 1, toRank: 2, cost: 2 },
    { skillId: "kenjutsu", fromRank: 2, toRank: 3, cost: 3 },
  ]);
  assert.equal(result.remaining, -1);
});

test("les sorts de départ respectent le rang effectif et l’élément", () => {
  const shugenja: CreationCatalog = {
    ...catalog,
    school: {
      ...catalog.school!,
      id: "shugenja",
      types: ["SHUGENJA"],
      affinity: "AIR",
      deficiency: "EARTH",
      spellRules: {
        text: "Choix de sorts",
        entries: [
          { kind: "ELEMENT_CHOICE", ring: "AIR", count: 1 },
          { kind: "ELEMENT_CHOICE", ring: "EARTH", count: 1 },
        ],
      },
    },
    spells: [
      {
        id: "air-2",
        slug: "air-2",
        name: "Air",
        rings: ["AIR"],
        description: "",
        tradition: "SHUGENJA",
        masteryLevel: 2,
        source,
      },
      {
        id: "air-3",
        slug: "air-3",
        name: "Air 3",
        rings: ["AIR"],
        description: "",
        tradition: "SHUGENJA",
        masteryLevel: 3,
        source,
      },
      {
        id: "earth-1",
        slug: "earth-1",
        name: "Terre",
        rings: ["EARTH"],
        description: "",
        tradition: "SHUGENJA",
        masteryLevel: 1,
        source,
      },
    ],
  };
  assert.deepEqual(
    eligibleSpells(shugenja, standard, 0, [], 3.5).map(({ slug }) => slug),
    ["air-2"],
  );
  assert.deepEqual(eligibleSpells(shugenja, standard, 1, [], 3.5), []);
  assert.deepEqual(eligibleSpells(catalog, standard, 0, [], 3.5), []);
});

test("trois sorts de Terre peuvent être ajoutés ensemble, sans dépasser le quota", () => {
  const shugenja: CreationCatalog = {
    ...catalog,
    school: {
      ...catalog.school!,
      types: ["SHUGENJA"],
      affinity: "EARTH",
      deficiency: "AIR",
      spellRules: {
        text: "Choix de sorts",
        entries: [{ kind: "ELEMENT_CHOICE", ring: "EARTH", count: 3 }],
      },
    },
    spells: ["terre-a", "terre-b", "terre-c", "terre-d"].map((slug) => ({
      id: slug,
      slug,
      name: slug,
      description: "",
      rings: ["EARTH"],
      tradition: "SHUGENJA",
      masteryLevel: 1,
      source,
    })),
  };
  const additions = shugenja.spells.map(({ slug }) => ({
    position: 0,
    ring: "EARTH" as const,
    slug,
  }));
  const choices = addStartingSpellChoices({}, additions.slice(0, 3));
  assert.ok(choices);
  assert.equal(remainingStartingSpellChoices(shugenja.school!.spellRules!, choices), 0);
  const evaluate = (spells: CharacterDraft["spells"]) =>
    evaluateStartingSpellChoices(shugenja, { ...standard, spells }, [], 3.5, true);
  const result = evaluate(choices);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(
    result.spells.map(({ slug }) => slug),
    ["terre-a", "terre-b", "terre-c"],
  );
  assert.ok(evaluate(addStartingSpellChoices({}, additions)!).issues.length);
});

test("les choix d’une ancienne école ne contribuent pas à une nouvelle création", () => {
  const result = evaluateCreation(origins, catalog, {
    ...standard,
    trainingKey: "ancienne",
    schoolSkills: { "0": ["kenjutsu"] },
  });
  assert.ok(
    result.issues.includes("Les choix de formation enregistrés correspondent à une autre école."),
  );
  assert.equal(result.grantedRanks.get("kenjutsu"), 1);
});

test("plusieurs avantages et désavantages persistent dans le budget de création", () => {
  const options = [
    { id: "adv1", kind: "ADVANTAGE", basePoints: 12 },
    { id: "adv2", kind: "ADVANTAGE", basePoints: 8 },
    { id: "dis1", kind: "DISADVANTAGE", basePoints: 5 },
    { id: "dis2", kind: "DISADVANTAGE", basePoints: 5 },
    { id: "dis3", kind: "DISADVANTAGE", basePoints: 2 },
    { id: "dis4", kind: "DISADVANTAGE", basePoints: 3 },
  ] as const;
  const traits = options.map((option) => ({
    ...option,
    slug: option.id,
    name: option.id,
    description: "",
    source,
  }));
  const advantages = traits.slice(0, 2);
  const disadvantages = traits.slice(2);
  for (const [count, value, credit] of [
    [0, 0, 0],
    [1, 5, 5],
    [2, 10, 10],
    [3, 12, 10],
    [4, 15, 10],
  ]) {
    const selections = [...advantages, ...disadvantages.slice(0, count)];
    const draft = {
      ...standard,
      traits: selections.map(({ id }) => ({ traitId: id, choices: {} })),
    };
    const result = evaluateCreation(origins, { ...catalog, traits }, draft);
    assert.deepEqual(result.issues, []);
    assert.deepEqual(
      result.pricedTraits.map(({ trait }) => trait.id),
      selections.map(({ id }) => id),
    );
    assert.equal(result.advantageSpent, 20);
    assert.equal(result.disadvantageValue, value);
    assert.equal(result.disadvantageCredit, credit);
    assert.equal(result.remaining, 40 + credit - 20);
    assert.equal(evaluateCreation(origins, { ...catalog, traits }, draft, 0).disadvantageCredit, 0);
    assert.equal(
      evaluateCreation(origins, { ...catalog, traits }, draft, 12).disadvantageCredit,
      Math.min(12, value),
    );
  }
});

test("les incompatibilités, les prérequis et le budget bloquent la création", () => {
  const base = { kind: "ADVANTAGE", basePoints: 25, description: "", source } as const;
  const first = { ...base, id: "first", slug: "first", name: "Premier" };
  const second = { ...base, id: "second", slug: "second", name: "Second" };
  const draft = {
    ...standard,
    traits: [first, second].map(({ id }) => ({ traitId: id, choices: {} })),
  };
  const overBudget = evaluateCreation(origins, { ...catalog, traits: [first, second] }, draft);
  assert.equal(overBudget.remaining, -10);
  assert.match(overBudget.issues.join(" "), /budget/);

  const incompatible = evaluateCreation(
    origins,
    {
      ...catalog,
      traits: [{ ...first, prerequisites: { excludesTraitSlugs: [second.slug] } }, second],
    },
    draft,
  );
  assert.match(incompatible.issues.join(" "), /Premier est indisponible/);

  const missing = evaluateCreation(
    origins,
    {
      ...catalog,
      traits: [{ ...first, prerequisites: { requiresTraitSlugs: ["absent"] } }, second],
    },
    draft,
  );
  assert.match(missing.issues.join(" "), /Premier est indisponible/);
});

test("le format de brouillon ne plafonne pas le nombre de sélections", () => {
  const traits = Array.from({ length: 151 }, (_, index) => ({
    traitId: `trait-${index}`,
    choices: {},
  }));
  assert.equal(draftSchema.parse({ ...standard, traits }).traits.length, 151);
});

test("Infâme convertit la Gloire initiale et la Souillure de l’Outremonde donne cinq points", () => {
  const traits = frenchCoreCatalog.characterTraits
    .filter(({ slug }) => ["fame", "infamous", "shadowlands-taint"].includes(slug))
    .map((trait) => ({
      ...trait,
      basePoints: trait.basePoints ?? null,
      source: { sourcebook: "Core Rulebook", page: trait.sourcePageStart },
    }));
  function scores(...slugs: string[]) {
    const { glory, infamy, taint } = evaluateCreation(
      origins,
      { ...catalog, traits },
      {
        ...standard,
        traits: slugs.map((slug) => ({
          traitId: traits.find((trait) => trait.slug === slug)!.id,
          choices: {},
        })),
      },
    );
    return { glory, infamy, taint };
  }
  assert.deepEqual(scores(), { glory: 1, infamy: 0, taint: 0 });
  assert.deepEqual(scores("fame"), { glory: 2, infamy: 0, taint: 0 });
  assert.deepEqual(scores("infamous"), { glory: 0, infamy: 1, taint: 0 });
  assert.deepEqual(scores("shadowlands-taint"), { glory: 1, infamy: 0, taint: 0.5 });
  assert.deepEqual(scores("infamous", "fame", "shadowlands-taint"), {
    glory: 0,
    infamy: 2,
    taint: 0.5,
  });
});

test("la création facture les variantes et limite les serviteurs selon le Statut", () => {
  const traits = frenchCoreCatalog.characterTraits
    .filter(({ slug }) => ["servant", "gentry", "sworn-enemy", "dependant"].includes(slug))
    .map((trait) => ({
      ...trait,
      basePoints: trait.basePoints ?? null,
      source: { sourcebook: "Core Rulebook", page: trait.sourcePageStart },
    }));
  const choose = (slug: string, choices: CharacterDraft["traits"][number]["choices"]) => ({
    traitId: traits.find((trait) => trait.slug === slug)!.id,
    choices,
  });
  const draft = {
    ...standard,
    traits: [
      choose("servant", {
        "servant-name": "Aki",
        "servant-type": "artisan",
        "additional-training": 1,
      }),
      choose("servant", { "servant-name": "Jun", "servant-type": "scribe" }),
      choose("gentry", { holding: "village" }),
      choose("sworn-enemy", { enmity: "kharmic", "higher-insight-ranks": 2 }),
      choose("dependant", { dependency: "5-points", "dependant-detail": "Enfant à charge" }),
    ],
  };
  const result = evaluateCreation(origins, { ...catalog, traits }, draft);
  assert.deepEqual(result.issues, []);
  assert.equal(result.advantageSpent, 21);
  assert.equal(result.disadvantageValue, 12);
  assert.equal(result.disadvantageCredit, 10);
  const extra = choose("servant", { "servant-name": "Taro", "servant-type": "groom" });
  const over = evaluateCreation(
    origins,
    { ...catalog, traits },
    { ...draft, traits: [...draft.traits, extra] },
  );
  assert.match(over.issues.join(" "), /nombre de serviteurs/);
});

test("fiançailles, Statut et part de Domaine sont calculés avant le budget", () => {
  const traits = frenchCoreCatalog.characterTraits
    .filter(({ slug }) =>
      ["gentry", "blissful-betrothal", "social-position", "blackmailed", "kharmic-tie"].includes(
        slug,
      ),
    )
    .map((trait) => ({
      ...trait,
      basePoints: trait.basePoints ?? null,
      source: { sourcebook: "Core Rulebook", page: trait.sourcePageStart },
    }));
  const choose = (slug: string, choices: CharacterDraft["traits"][number]["choices"]) => ({
    traitId: traits.find((trait) => trait.slug === slug)!.id,
    choices,
  });
  const result = evaluateCreation(
    origins,
    { ...catalog, traits },
    {
      ...standard,
      traits: [
        choose("gentry", { holding: "province", contribution: 10 }),
        choose("social-position", {}),
        choose("blackmailed", {}),
        choose("blissful-betrothal", { betrothed: "Aki" }),
        choose("kharmic-tie", { person: "Aki", points: 2 }),
      ],
    },
  );
  assert.deepEqual(result.issues, []);
  assert.equal(result.status, 2);
  assert.equal(result.disadvantageCredit, 2);
  assert.deepEqual(
    result.pricedTraits.map(({ points }) => points),
    [8, 4, 2, 3, 1],
  );
  assert.match(
    evaluateCreation(
      origins,
      { ...catalog, traits },
      {
        ...standard,
        traits: [choose("gentry", { holding: "village", contribution: 9 })],
      },
    ).issues.join(" "),
    /Domaine/,
  );
});

test("l’accord suit les choix, et les effets accordés modifient la création", () => {
  const traits = frenchCoreCatalog.characterTraits
    .filter(({ slug }) =>
      ["forbidden-knowledge", "inheritance", "weakness", "imperial-spouse"].includes(slug),
    )
    .map((trait) => ({
      ...trait,
      basePoints: trait.basePoints ?? null,
      source: { sourcebook: "Core Rulebook", page: trait.sourcePageStart },
    }));
  const skill = { ...catalog.skills[0], id: "kolat", name: "Kolat", slug: "lore-kolat" };
  const choose = (slug: string, choices: CharacterDraft["traits"][number]["choices"]) => ({
    traitId: traits.find((trait) => trait.slug === slug)!.id,
    choices,
  });
  const knowledge = choose("forbidden-knowledge", { subject: "kolat" });
  const agreement = { choices: knowledge.choices, note: "Connaissance approuvée par le MJ." };
  const settings = { ...catalog, traits, skills: [...catalog.skills, skill] };
  const result = evaluateCreation(origins, settings, {
    ...standard,
    traits: [
      { ...knowledge, agreement },
      choose("inheritance", { heirloom: "Biwa transmis" }),
      choose("weakness", { attribute: "STRENGTH" }),
      choose("imperial-spouse", { spouse: "Aki" }),
    ],
  });
  assert.deepEqual(result.issues, []);
  assert.equal(result.status, 1.5);
  assert.equal(result.grantedRanks.get(skill.id), 1);
  assert.ok(result.items.includes("Biwa transmis"));
  assert.equal(
    result.attributes.STRENGTH,
    evaluateCreation(origins, settings, standard).attributes.STRENGTH,
  );
  const stale = evaluateCreation(origins, settings, {
    ...standard,
    traits: [{ ...knowledge, choices: { subject: "lying-darkness" }, agreement }],
  });
  assert.match(stale.issues.join(" "), /accord du MJ/);
});

test("les conditions de variantes et la phase d’acquisition bloquent les choix interdits", () => {
  const traits = frenchCoreCatalog.characterTraits
    .filter(({ slug }) =>
      [
        "multiple-schools",
        "touch-of-the-spirit-realms",
        "cursed-by-the-realm",
        "inheritance",
        "elemental-imbalance",
      ].includes(slug),
    )
    .map((trait) => ({
      ...trait,
      basePoints: trait.basePoints ?? null,
      source: { sourcebook: "Core Rulebook", page: trait.sourcePageStart },
    }));
  const choose = (slug: string, choices: CharacterDraft["traits"][number]["choices"]) => ({
    traitId: traits.find((trait) => trait.slug === slug)!.id,
    choices,
  });
  const result = evaluateCreation(
    origins,
    { ...catalog, traits },
    {
      ...standard,
      traits: [
        choose("multiple-schools", {}),
        choose("touch-of-the-spirit-realms", { realm: "jigoku" }),
        choose("elemental-imbalance", { ring: "FIRE", rank: 2 }),
      ],
    },
  );
  assert.ok(result.issues.some((issue) => /Écoles multiples/.test(issue)));
  assert.ok(result.issues.some((issue) => /Touché.*prérequis/.test(issue)));
  assert.ok(result.issues.some((issue) => /Déséquilibre élémentaire/.test(issue)));
  const yomi = evaluateCreation(
    origins,
    { ...catalog, traits },
    {
      ...standard,
      traits: [
        choose("cursed-by-the-realm", { realm: "yomi" }),
        choose("inheritance", { heirloom: "Biwa" }),
      ],
    },
  );
  assert.ok(yomi.issues.some((issue) => /Héritage.*incompatible/.test(issue)));
});

test("le budget initial est personnalisable dès la création de la fiche", () => {
  const result = evaluateCreation(origins, catalog, standard, undefined, {
    startingXp: 17,
    deferSpells: true,
  });
  assert.deepEqual(result.issues, []);
  assert.equal(result.initialBudget, 17);
  assert.equal(result.remaining, 17);
  assert.deepEqual(result.skillPurchases, []);
});

test("la formation limite le choix aux profils autorisés et conserve les quantités", () => {
  const options = (label: string) => equipmentOptions(label, catalog.equipmentProfiles)!;
  assert.deepEqual(
    options("Une lance au choix").map((o) => o.value),
    ["Kumade", "Mai Chong", "Lance", "Nage-yari", "Yari"],
  );
  assert.ok(options("Arme lourde ou arme d’hast").some((o) => o.value === "Naginata"));
  assert.ok(
    !options("1 arme au choix").some(
      (o) => o.profile.slug === "unarmed" || o.profile.category !== "WEAPON",
    ),
  );
  assert.deepEqual(
    options("Arc (avec 20 flèches) ou couteau").find((o) => o.value === "Yumi")?.items,
    ["Yumi", "20 flèches"],
  );
  assert.deepEqual(
    options("1 arme au choix (ou une paire de couteaux)").find((o) => o.value === "Tanto × 2")
      ?.items,
    ["Tanto", "Tanto"],
  );
  const restricted = {
    ...catalog,
    school: {
      ...catalog.school!,
      equipment: { items: ["Une arme lourde ou arme d’hast au choix"], currency: {} },
    },
  };
  for (const name of ["Katana", "Arme inventée", "Tetsubo"]) {
    const result = evaluateCreation(origins, restricted, {
      ...standard,
      trainingKey: standard.schoolId,
      equipment: { 0: name },
    });
    assert.equal(result.items.includes(name), name === "Tetsubo");
    assert.equal(
      result.issues.some((i) => i.includes("équipement demandé")),
      name !== "Tetsubo",
    );
  }
});
