import assert from "node:assert/strict";
import { test } from "node:test";

import {
  compileSchoolSkills,
  getSchoolSkillImport,
  schoolSkillImports,
  skillCatalog,
  skillSeed,
} from "../../../prisma/data/l5r-4e-core/skill-catalog";
import {
  evaluateSchoolSkillRequirements,
  getSkillBaseRolls,
  getSkillEmphasisLimit,
  getSkillInsightBonus,
  getSkillMasteries,
  matchesSkillFilter,
  skillEmphasisRule,
} from "./skill-rules";

test("les jets de base ajoutent le rang de compétence aux dés lancés", () => {
  assert.deepEqual(getSkillBaseRolls(["REFLEXES"], { REFLEXES: 2 }, 3), [
    { attribute: "REFLEXES", pool: { rolled: 5, kept: 2 } },
  ]);
  assert.deepEqual(
    getSkillBaseRolls(["AGILITY", "INTELLIGENCE"], { AGILITY: 4, INTELLIGENCE: 2 }, 7),
    [
      { attribute: "AGILITY", pool: { rolled: 11, kept: 4 } },
      { attribute: "INTELLIGENCE", pool: { rolled: 9, kept: 2 } },
    ],
  );
  assert.deepEqual(getSkillBaseRolls([], { AGILITY: 4 }, 2), []);
  assert.deepEqual(getSkillBaseRolls(["INTELLIGENCE"], {}, 2), [
    { attribute: "INTELLIGENCE", pool: null },
  ]);
});

function school(slug: string) {
  const versions = schoolSkillImports.find(({ english }) => english.slug === slug);
  assert.ok(versions);
  return versions;
}

function skill(slug: string) {
  const found = skillSeed.skills.find((row) => row.slug === slug);
  assert.ok(found);
  return { ...found, category: found.category ?? null, group: found.group ?? null };
}

test("les spécialisations n’ont pas de rang propre et leur plafond progresse aux rangs impairs", () => {
  assert.deepEqual(
    Array.from({ length: 10 }, (_, i) => getSkillEmphasisLimit(i + 1)),
    [1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
  );
  assert.equal(skillEmphasisRule.experienceCost, 2);
});

test("les capacités de Courtisan et d’Étiquette cumulent leurs bonus par seuil", () => {
  const masteries = (slug: string) =>
    skillSeed.masteries.filter((row) => row.skillId === skill(slug).id);
  assert.equal(getSkillInsightBonus([{ rank: 2, masteries: masteries("courtier") }]), 0);
  assert.equal(getSkillInsightBonus([{ rank: 5, masteries: masteries("courtier") }]), 3);
  assert.equal(getSkillInsightBonus([{ rank: 7, masteries: masteries("courtier") }]), 10);
  assert.equal(
    getSkillInsightBonus([
      { rank: 10, masteries: masteries("courtier") },
      { rank: 3, masteries: masteries("etiquette") },
    ]),
    13,
  );
});

test("le rang 10 donne une seule capacité générale, même pour une compétence sans maîtrise particulière", () => {
  assert.deepEqual(getSkillMasteries([], 9), []);
  const [capability] = getSkillMasteries([], 10);
  assert.equal(capability.rank, 10);
  assert.equal(capability.sourcePage, 133);
  assert.ok(skillCatalog.every(({ masteries }) => masteries.every(({ rank }) => rank < 10)));
  const mastery = skillSeed.masteries.find(
    ({ skillId, rank }) => skillId === skill("spellcraft").id && rank === 5,
  );
  assert.ok(mastery);
  assert.match(mastery.description, /incantation/);
  assert.equal(getSkillInsightBonus([{ rank: 5, masteries: [mastery] }]), 0);
});

test("les groupes, catégories et qualifications contextuelles restent distincts", () => {
  assert.notEqual(skill("games-go").id, skill("games-shogi").id);
  assert.deepEqual(skill("games-go").usualAttributes, ["INTELLIGENCE"]);
  assert.deepEqual(skill("lore-maho").usualAttributes, ["INTELLIGENCE"]);
  assert.ok(matchesSkillFilter(skill("lore-maho"), { anyOf: [{ group: "LORE" }] }));
  assert.ok(!matchesSkillFilter(skill("lore-maho"), { excludeLow: true }));
  assert.ok(!matchesSkillFilter(skill("ninjutsu"), { excludeLow: true }));
  assert.ok(matchesSkillFilter(skill("theology"), { anyOf: [{ group: "LORE" }] }));
  assert.ok(!matchesSkillFilter(skill("calligraphy"), { anyOf: [{ group: "ARTISAN" }] }));
  assert.deepEqual(skill("calligraphy").effectGroups, ["ARTISAN"]);
});

test("les écoles reprennent les rangs, références spécialisées et choix ouverts des deux catalogues", () => {
  const all = schoolSkillImports.map((versions) => {
    const english = getSchoolSkillImport(
      {
        ...versions.english,
        startingSkills: versions.english.startingSkills ?? null,
        prerequisites: versions.english.prerequisites ?? null,
      },
      versions,
    );
    const french = getSchoolSkillImport(
      {
        ...versions.french,
        startingSkills: versions.french.startingSkills ?? null,
        prerequisites: versions.french.prerequisites ?? null,
      },
      versions,
    );
    assert.deepEqual(english.grants, french.grants);
    assert.deepEqual(english.requirements, french.requirements);
    return french;
  });
  assert.equal(all.flatMap(({ grants }) => grants).length, 353);
  assert.equal(all.flatMap(({ requirements }) => requirements).length, 25);
  const ikoma = school("ikoma-bard-school");
  assert.ok(
    compileSchoolSkills(ikoma.english, ikoma.french).grants.some(
      ({ skillId, emphasisId }) =>
        skillId === skill("lore-history").id && emphasisId === `${skillId}-lion-clan`,
    ),
  );
  const tsi = school("tsi-smith-school");
  assert.ok(
    compileSchoolSkills(tsi.english, tsi.french).choices.some(
      (choice) => choice.kind === "FILTER" && choice.rank === 2 && choice.count === 1,
    ),
  );
  const usagi = school("usagi-bushi-school");
  const usagiRules = compileSchoolSkills(usagi.english, usagi.french);
  const eraChoice = usagiRules.choices.find(({ kind }) => kind === "MANUAL");
  assert.ok(eraChoice);
  assert.deepEqual(
    usagiRules.grants
      .filter(({ position }) => position === eraChoice.position)
      .map(({ skillId }) => skillId),
    [skill("lore-maho").id, skill("lore-kolat").id],
  );
});

test("une modification inconnue du JSON historique est signalée avant de fabriquer une relation", () => {
  const versions = school("ikoma-bard-school");
  assert.throws(
    () =>
      getSchoolSkillImport(
        {
          ...versions.french,
          prerequisites: versions.french.prerequisites ?? null,
          startingSkills: { entries: [{ kind: "SKILL", name: "Libellé à vérifier", rank: 1 }] },
        },
        versions,
      ),
    /Verify the existing skill data/,
  );
});

test("The Lion’s Pride exige Art de la guerre 5 et quatre compétences d’arme distinctes au rang 3", () => {
  const lion = school("the-lions-pride");
  const { requirements, criteria } = compileSchoolSkills(lion.english, lion.french);
  const acquired = [
    { skill: skill("battle"), rank: 5, emphasisIds: [] },
    ...["kenjutsu", "kyujutsu", "heavy-weapons", "spears"].map((slug) => ({
      skill: skill(slug),
      rank: 3,
      emphasisIds: [],
    })),
  ];
  const check = (entries: typeof acquired) =>
    evaluateSchoolSkillRequirements(
      requirements.map((requirement) => ({
        ...requirement,
        emphasisId: requirement.emphasisId ?? null,
      })),
      criteria,
      entries,
    );
  assert.ok(check(acquired));
  assert.ok(!check([...acquired.slice(0, -1), acquired[1]]));
  assert.ok(
    !check(
      acquired.map((entry) => (entry.skill.slug === "battle" ? { ...entry, rank: 4 } : entry)),
    ),
  );
});

test("la théologie et le tatouage ont chacun une seule fiche active dans le seed", () => {
  const togashi = school("togashi-tattooed-order");
  const asako = school("asako-loremaster-school");
  const swordmasters = school("swordmasters");
  assert.ok(
    !skillSeed.skills.some(({ slug }) => slug === "lore-theology" || slug === "craft-tattooing"),
  );
  assert.ok(
    compileSchoolSkills(togashi.english, togashi.french).grants.some(
      ({ skillId }) => skillId === skill("artisan-tattooing").id,
    ),
  );
  const theology = skill("theology");
  assert.ok(
    compileSchoolSkills(asako.english, asako.french).grants.some(
      ({ skillId, emphasisId }) =>
        skillId === theology.id && emphasisId === `${theology.id}-fortunes`,
    ),
  );
  assert.ok(
    compileSchoolSkills(swordmasters.english, swordmasters.french).requirements.some(
      ({ skillId, minRank }) => skillId === theology.id && minRank === 4,
    ),
  );
});
