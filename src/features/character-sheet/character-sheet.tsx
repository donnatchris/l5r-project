"use client";

import { perceptionBonus, spellCombatBonuses } from "@/rules-engine/combat-actions";
import { SheetTabs } from "./sheet-tabs";
import { SheetSection } from "./sheet-section";
import { SheetHelp, SheetPopover } from "./sheet-help";
import { skillCategories } from "@/features/skill-categories";
import { AttackTable, DefensePanel, EquipmentPanel, useSheetEquipment } from "./equipment-panel";
import type { Equipment } from "@/rules-engine/equipment-schema";
import { armorPenalty, type Gear, type InventoryItem } from "@/rules-engine/equipment";
import { MoneyPanel } from "./money-panel";
import { currencies } from "./schemas";
import { InitiativePanel } from "./initiative-panel";
import { CombatReferences } from "./combat-reference";
import type { SourcebookOption } from "@/rules-engine/sourcebooks";
import { HealthPanel, SheetSettings } from "./health-panel";
import { remainingCreationChoices } from "./creation-reminder";
import { compareSpells, orderSpellElements } from "./spell-order";
import { Popover } from "@base-ui/react/popover";
import {
  Award,
  Crown,
  Dices,
  Droplet,
  Moon,
  ScrollText,
  Sparkles,
  Sun,
  Swords,
  ChevronDown,
  CircleDot,
  Flame,
  GraduationCap,
  Mountain,
  TriangleAlert,
  Waves,
  Wind,
} from "lucide-react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";

import { MenuLink } from "@/components/menu-link";
import { cinzel } from "@/app/fonts";
import { DiceRoller, SpendVoidContext, type DiceRollCost } from "@/components/dice-roller";
import { getRankPool, getSkillDiceOptions } from "@/rules-engine/dice";
import type {
  CharacterEntryReference,
  readCharacter,
} from "@/features/character-builder/character-service";
import { attributeLabels, ringLabels } from "@/features/character-builder/components/fields";
import type { SpellOption } from "@/rules-engine/creation/character-catalog";
import { ringTraits } from "@/rules-engine/creation/character-rules";
import { characterNotesMaxLength } from "@/rules-engine/creation/character-schema";
import {
  recoveryHint,
  healingPool,
  focusContexts,
  poolLabel,
  skillContexts,
} from "@/rules-engine/masteries";
import { getSkillBaseRolls, getSkillMasteries } from "@/rules-engine/creation/skill-rules";
import type { CharacterQuestion } from "@/generated/prisma/client";
import { schoolRankAt } from "@/rules-engine/progression/school-transition";
import type {
  DraftSkill,
  FreeKind,
  SheetDraftBase,
  Step,
} from "@/rules-engine/progression/sheet-draft";
import {
  getCastingSchoolRank,
  getSpellAffinityModifier,
  getSpellCastingPool,
  getSpellSlotCapacity,
  getSpellSlotReserves,
  getSpellTargetNumber,
} from "@/rules-engine/spell-rules";

import { changeVoidPointsAction, spendSpellCastAction } from "./actions";
import {
  AdjustmentInput,
  EmphasisControl,
  ResetSpellSlots,
  SpellSlots,
  spellSlotPositions,
  Stepper,
  VoidPoints,
} from "./edit-controls";
import { SheetCreationDialog, SheetEditToolbar, useSheetEditor } from "./sheet-editor";
import type { StepTarget } from "./schemas";
import styles from "./character-sheet.module.css";
import { RankSpellPicker } from "./rank-spell-picker";
import { StartingSpellPicker } from "./starting-spell-picker";
import { FreePicker } from "./free-picker";
import { TattooList } from "./tattoo-picker";
import {
  phoenixThreshold,
  defaultWoundMultiplier,
  woundMultiplierSchema,
} from "@/rules-engine/wounds";
import { AcquisitionPicker } from "./acquisition-picker";
import { TraitPicker } from "./trait-picker";
import { KihoPicker, kihoDetails } from "./kiho-picker";
import { KataPicker } from "./kata-picker";
import { TechniquePicker } from "./technique-picker";
import { PrintButton } from "./print-button";

type Character = Omit<
  NonNullable<Awaited<ReturnType<typeof readCharacter>>>,
  | "honor"
  | "glory"
  | "infamy"
  | "taint"
  | "status"
  | "draftTraining"
  | "rankPricingTraits"
  | "questionAnswers"
  | "notes"
  | "updatedAt"
>;
type StepFor = (target: StepTarget) => ((delta: Step) => void) | undefined;
type Summary = NonNullable<Character["summary"]>;
type SheetEntry = {
  name: string;
  reference?: CharacterEntryReference;
  xpDelta?: number | null;
  acquisitionNote?: string | null;
  variant?: ReactNode;
};

// Original typographic seals keyed by the catalog slug.
const affiliationSeals = new Map([
  ["crab-clan", { accent: "#547aa6", seal: "蟹" }],
  ["crane-clan", { accent: "#75aec9", seal: "鶴" }],
  ["dragon-clan", { accent: "#639778", seal: "龍" }],
  ["lion-clan", { accent: "#ba9345", seal: "獅" }],
  ["mantis-clan", { accent: "#448e86", seal: "螳" }],
  ["phoenix-clan", { accent: "#c7774b", seal: "鳳" }],
  ["scorpion-clan", { accent: "#b5485c", seal: "蠍" }],
  ["unicorn-clan", { accent: "#9876b2", seal: "麒" }],
  ["spider-clan", { accent: "#786e81", seal: "蛛" }],
  ["badger-clan", { accent: "#8a8580", seal: "狢" }],
  ["bat-clan", { accent: "#776daf", seal: "蝠" }],
  ["boar-clan", { accent: "#998050", seal: "猪" }],
  ["dragonfly-clan", { accent: "#6296ae", seal: "蜻" }],
  ["falcon-clan", { accent: "#73926c", seal: "隼" }],
  ["fox-clan", { accent: "#b67449", seal: "狐" }],
  ["hare-clan", { accent: "#ad6577", seal: "兎" }],
  ["monkey-clan", { accent: "#bc8e52", seal: "猿" }],
  ["oriole-clan", { accent: "#ad934b", seal: "黄" }],
  ["ox-clan", { accent: "#917164", seal: "牛" }],
  ["snake-clan", { accent: "#6f8f64", seal: "蛇" }],
  ["sparrow-clan", { accent: "#9d806c", seal: "雀" }],
  ["tortoise-clan", { accent: "#738c73", seal: "亀" }],
  ["centipede-clan", { accent: "#bb8052", seal: "蜈" }],
  ["wasp-clan", { accent: "#bd9845", seal: "蜂" }],
  ["imperial-families", { accent: "#638c70", seal: "帝" }],
  ["brotherhood-of-shinsei", { accent: "#9b865f", seal: "道" }],
]);

const ringDisplay = [
  { key: "AIR", icon: Wind, color: "#387c79" },
  { key: "EARTH", icon: Mountain, color: "#89652e" },
  { key: "FIRE", icon: Flame, color: "#ae402d" },
  { key: "WATER", icon: Waves, color: "#326599" },
  { key: "VOID", icon: CircleDot, color: "#705489" },
] as const;

const universalSpellSlugs = ["commune", "sense", "summon"];

const socialScoreFormat = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function CharacterSheet({
  sourcebooks,
  id,
  character,
  base,
  revision,
  afterCreation,
  spellCatalog,
  questions,
  inventory,
  equipmentCatalog,
}: {
  inventory: InventoryItem[];
  equipmentCatalog: Equipment[];
  id: string;
  sourcebooks: SourcebookOption[];
  character: Character;
  base: SheetDraftBase;
  revision: string;
  afterCreation: boolean;
  spellCatalog: SpellOption[];
  questions: CharacterQuestion[];
}) {
  const {
    affiliation,
    familyProfile,
    schoolHistory,
    resources: allResources,
    traits,
    disadvantageCredit,
    references,
    sources,
  } = character;
  const editor = useSheetEditor(id, base, revision, afterCreation);
  const preview = editor.preview;
  const stepFor: StepFor = (target) =>
    editor.active ? (delta) => editor.step(target, delta) : undefined;
  const social = preview?.social ?? base.social;
  const honorRank = social.honor === null ? undefined : Math.floor(social.honor / 10);
  const remainingXp = preview?.remainingXp ?? character.remainingXp;
  const attributes = preview?.attributes ?? character.summary?.attributes;
  const effectiveAttributes = { ...attributes };
  for (const attribute of character.weaknesses) {
    if (effectiveAttributes[attribute] !== undefined) effectiveAttributes[attribute]--;
  }
  const trained = preview?.acquired ?? base.training?.skills ?? [];
  const summary =
    character.summary && preview?.rings && preview.insight
      ? {
          ...character.summary,
          ...preview.insight,
          attributes: preview.attributes,
          rings: preview.rings,
          skills: [
            ...preview.acquired.map((skill) => ({
              id: skill.id,
              name: skill.name,
              category: skill.category,
              rank: skill.rank,
              schoolSkill: skill.schoolSkill,
              emphases: skill.selectedEmphases,
              availableEmphases: skill.emphases.filter(
                ({ name }) => !skill.selectedEmphases.includes(name),
              ),
              openEmphasis: skill.emphasisMode === "OPEN",
              rolls: getSkillBaseRolls(skill.usualAttributes, effectiveAttributes, skill.rank),
            })),
            ...character.summary.skills.filter(({ id }) => id === null),
          ].sort(
            (a, b) =>
              Number(b.schoolSkill) - Number(a.schoolSkill) || a.name.localeCompare(b.name, "fr"),
          ),
        }
      : character.summary;
  const casting = spellCasting(
    id,
    character,
    summary,
    trained.find((s) => s.slug === "spellcraft")?.rank,
  );
  const resources = allResources.filter(
    ({ name }) => !currencies.some((currency) => currency === name),
  );
  const equipment = useSheetEquipment(inventory, equipmentCatalog, {
    attributes: effectiveAttributes,
    training: {
      actions: character.combatActions,
      rings: summary?.rings ?? {},
      insight: summary?.insightRank,
      honor: honorRank,
      tattooRank: editor.tattoos?.rank,
      castingRank: casting.schoolRank ?? undefined,
      schoolRanks: Object.fromEntries(
        schoolHistory.flatMap((step) => {
          const rank = schoolRankAt(step, summary?.insightRank);
          return rank ? [[step.id, rank]] : [];
        }),
      ),
      activeTattoos: character.tattooTraining.known.filter((t) => t.active).map((t) => t.tattooId),
    },
    skills: trained,
    water: preview?.rings?.WATER ?? character.summary?.rings.WATER,
    air: preview?.rings?.AIR ?? character.summary?.rings.AIR,
  });
  const perception = perceptionBonus(equipment.stats.training);
  const acquiredIds = new Set(summary?.skills.map(({ id }) => id));
  const skillOptions = editor.catalog.filter(({ id }) => !acquiredIds.has(id));
  const name = character.name || "Personnage sans nom";
  const motto = affiliation?.motto?.trim();
  const headingName = editor.active ? editor.name.trim() || name : name;
  // Escape CSS string delimiters and HTML style tags in user-provided names.
  const printIdentity = [
    headingName,
    affiliation?.name ?? "Sans affiliation",
    `Famille ${familyProfile?.family.name ?? "non renseignée"}`,
  ]
    .join(" · ")
    .replace(/["\\<\n\r\f]/g, (char) => `\\${char.charCodeAt(0).toString(16)} `);
  const { accent, seal } = affiliationSeals.get(affiliation?.slug ?? "") ?? { accent: "#9b8a73" };
  const socialStats = [
    { label: "Honneur", score: "honor", icon: Award },
    { label: "Souillure", score: "taint", icon: Droplet },
    { label: "Gloire", score: "glory", icon: Sun },
    { label: "Infamie", score: "infamy", icon: Moon },
    { label: "Statut", score: "status", icon: Crown },
  ] as const;
  const advantages: SheetEntry[] = [];
  const disadvantages: SheetEntry[] = [];
  for (const { name, kind, points, reference, acquisitionNote, variant } of traits) {
    if (kind === "ADVANTAGE") {
      advantages.push({
        name,
        reference,
        acquisitionNote,
        variant,
        xpDelta: points === null ? null : -points,
      });
    } else {
      disadvantages.push({ name, reference, acquisitionNote, variant, xpDelta: points });
    }
  }
  const listedCredit = disadvantages.reduce((total, { xpDelta }) => total + (xpDelta ?? 0), 0);
  const techniques = referencedEntries(summary?.techniques, references.techniques);
  for (const technique of editor.techniques?.learned ?? []) {
    techniques.push({
      name: technique.name,
      reference: technique,
      variant: (
        <>
          {technique.schoolName} ·{" "}
          <SheetHelp topic="schoolRank">Rang d’école {technique.schoolRank}</SheetHelp>
          {" · "}
          <SheetHelp topic="insightRank">Rang de Réputation {technique.insightRank}</SheetHelp>
        </>
      ),
    });
  }
  const katas = referencedEntries(summary?.katas, references.katas);
  for (const kata of preview?.katas ?? []) {
    katas.push({
      name: kata.name,
      reference: kata,
      variant: `${ringLabels[kata.ring]} · Maîtrise ${kata.masteryLevel} · ${kata.masteryLevel} XP à enregistrer`,
    });
  }

  const missingChoices =
    !editor.active &&
    remainingCreationChoices({
      startingSpells: character.startingSpells,
      kihos: editor.kihos?.groups,
      tattooSteps: base.tattoos?.steps,
      tattoos: editor.tattoos?.groups,
    });

  const knownAbilities = {
    technique: [
      ...character.startingTechniqueIds,
      ...(editor.techniques?.learned ?? []).map((t) => t.id),
    ],
    tattoo: [
      ...character.tattooTraining.known.map((t) => t.tattooId),
      ...(editor.tattoos?.added ?? []).map((t) => t.id),
    ],
    kiho: [...character.kihos.map((k) => k.id), ...editor.kihoChoices.map((k) => k.id)],
    kata: [...character.kataIds, ...(preview?.katas ?? []).map((k) => k.id)],
    spell: [
      ...character.spells,
      ...(editor.rankSpells?.added ?? []),
      ...(editor.startingSpells ?? []),
    ].map((s) => s.slug),
  };
  const freePicker = (kind?: FreeKind) => {
    if (!editor.active || !character.allowFreeAdditions) return null;
    const picker = <FreePicker id={id} editor={editor} kind={kind} known={knownAbilities} />;
    return kind ? <div className={styles.sectionActions}>{picker}</div> : picker;
  };

  const sheet = (
    <main
      data-character-sheet
      className={styles.page}
      style={{ "--clan-accent": accent } as CSSProperties}
    >
      {afterCreation && <SheetCreationDialog />}
      <div className={styles.toolbar}>
        <MenuLink />
        <div className={styles.toolbarActions}>
          <DiceRoller
            custom
            label="Jet libre"
            className={styles.actionButton}
            explodeTens
            rerollOnes={false}
          >
            <Dices size={19} aria-hidden="true" />
          </DiceRoller>
          <SheetSettings
            sourcebooks={sourcebooks}
            allowedSourcebookIds={character.allowedSourcebookIds}
            allowOptionalKihos={character.allowOptionalKihos}
            allowFreeAdditions={character.allowFreeAdditions}
            id={id}
            override={character.woundMultiplier}
            campaign={character.campaign?.woundMultiplier}
            disabled={editor.pending || editor.dirty}
          />
          <PrintButton />
          {freePicker()}
          <SheetEditToolbar editor={editor} />
        </div>
      </div>

      {missingChoices && (
        <div className={styles.creationReminder} role="status">
          <TriangleAlert size={22} aria-hidden="true" />
          <div>
            <strong>Création à terminer</strong>
            <p>
              Il vous reste à choisir {missingChoices} de départ. Cliquez sur « Modifier » pour
              continuer.
            </p>
          </div>
        </div>
      )}

      <article className={styles.sheet} aria-labelledby="character-name">
        <style>{`@page characterSheet {
					@top-left {
						content: "${printIdentity}";
						font: 9pt/1.2 sans-serif;
						overflow-wrap: anywhere;
					}
				}`}</style>
        <header className={styles.identity}>
          <div className={styles.identityContent}>
            {seal && (
              <span className={styles.clanSeal} lang="ja" aria-hidden="true">
                {seal}
              </span>
            )}
            <div className={styles.identityText}>
              <div className={styles.clan}>
                <p className={styles.affiliation}>
                  {affiliation ? (
                    <IdentityName
                      name={affiliation.name}
                      description={affiliation.description?.trim() || affiliation.summary}
                    />
                  ) : (
                    "Sans affiliation"
                  )}
                </p>
                {summary && (
                  <p className={styles.insightRank}>
                    <SheetHelp topic="insightRank">Rang {summary.insightRank}</SheetHelp>
                  </p>
                )}
              </div>
              <h1
                id="character-name"
                className={cinzel.className}
                aria-label={editor.active ? headingName : undefined}
              >
                {editor.active ? (
                  <>
                    <span className={styles.namePreview}>{headingName}</span>
                    <input
                      type="text"
                      className={styles.nameInput}
                      aria-label="Nom du personnage"
                      placeholder="Nom du personnage"
                      maxLength={100}
                      value={editor.name}
                      onChange={(event) => editor.rename(event.target.value)}
                      disabled={editor.pending}
                    />
                  </>
                ) : (
                  name
                )}
              </h1>
              {(familyProfile || schoolHistory.length > 0) && (
                <dl className={styles.lineage}>
                  {familyProfile && (
                    <div>
                      <dt>Famille</dt>
                      <dd>
                        <IdentityName
                          name={familyProfile.family.name}
                          description={familyProfile.description}
                          source={{
                            sourcebook: familyProfile.sourcebook.name,
                            page: familyProfile.sourcePage,
                          }}
                        />
                      </dd>
                    </div>
                  )}
                  {schoolHistory.length > 0 && (
                    <div>
                      <dt>{schoolHistory.length > 1 ? "Écoles" : "École"}</dt>
                      {schoolHistory.map((school, index) => (
                        <dd key={school.id} className={styles.schoolLine}>
                          <IdentityName name={school.name} {...school.reference} />
                          <SheetHelp topic="schoolRank">
                            Rang {schoolRankAt(school, summary?.insightRank) ?? "inconnu"}
                          </SheetHelp>
                          {index === 0 && schoolHistory.length > 1 && <small>Active</small>}
                        </dd>
                      ))}
                    </div>
                  )}
                </dl>
              )}
            </div>
          </div>
          {motto && (
            <p className={styles.motto} title={motto}>
              « {motto} »
            </p>
          )}
        </header>

        <SheetTabs
          stats={
            <dl className={styles.stats}>
              {socialStats.map(({ label, score, icon: Icon }) => (
                <div key={score}>
                  <dt>
                    <Icon aria-hidden="true" />
                    <SheetHelp topic={score}>{label}</SheetHelp>
                  </dt>
                  <dd>
                    <span className={styles.socialScore}>
                      {social[score] === null ? "—" : socialScoreFormat.format(social[score] / 10)}
                      {score === "honor" && <RankRoll label={label} rank={honorRank} />}
                    </span>
                    {editor.active && (
                      <AdjustmentInput
                        label={label}
                        adjust={(points) => editor.adjustPoints(score, points)}
                        disabled={editor.pending}
                      />
                    )}
                  </dd>
                </div>
              ))}
              {summary && (
                <div>
                  <dt>
                    <ScrollText aria-hidden="true" />
                    <SheetHelp topic="insight">Réputation</SheetHelp>
                  </dt>
                  <dd>{summary.insight}</dd>
                </div>
              )}
              <div>
                <dt>
                  <Swords aria-hidden="true" />
                  <SheetHelp topic="spentXp">XP dépensés</SheetHelp>
                </dt>
                <dd>{preview?.spentXp ?? character.spentXp ?? "—"}</dd>
              </div>
              <div>
                <dt>
                  <Sparkles aria-hidden="true" />
                  <SheetHelp topic="remainingXp">XP restants</SheetHelp>
                </dt>
                <dd className={remainingXp < 0 ? styles.negativeXp : undefined}>
                  {remainingXp}
                  {editor.active && (
                    <AdjustmentInput
                      label="XP restants"
                      unit="XP"
                      adjust={(points) => editor.adjustPoints("xp", points)}
                      disabled={editor.pending}
                    />
                  )}
                </dd>
              </div>
            </dl>
          }
          characteristics={
            <>
              {character.weaknesses.length > 0 && (
                <p className={styles.ledgerNote}>
                  Faiblesse ·{" "}
                  {character.weaknesses
                    .map(
                      (attribute) =>
                        `${attributeLabels[attribute]} ${summary?.attributes[attribute] ?? "—"} → ${effectiveAttributes[attribute] ?? "—"} pour les jets concernés`,
                    )
                    .join(" · ")}
                </p>
              )}
              {summary ? (
                <RingPanel
                  perception={perception}
                  id={id}
                  summary={summary}
                  effectiveAttributes={effectiveAttributes}
                  voidPoints={character.voidPoints}
                  stepFor={stepFor}
                  disabled={editor.pending}
                />
              ) : (
                <SheetSection id="sheet-rings" title="Anneaux et Traits" topic="rings" empty>
                  <p className={styles.muted}>Anneaux et traits non renseignés.</p>
                </SheetSection>
              )}

              <SheetSection
                id="sheet-skills"
                title="Compétences"
                empty={!summary?.skills.length}
                topic="skills"
              >
                {!summary?.skills.length && (
                  <p className={`${styles.muted} print:hidden`}>Aucune compétence acquise.</p>
                )}
                {!!summary?.skills.length && (
                  <SkillTable
                    perception={perception}
                    skills={summary.skills}
                    trained={trained}
                    armor={equipment.summary.armor}
                    mounted={equipment.mounted}
                    voidRank={summary.rings.VOID}
                    effectiveAttributes={effectiveAttributes}
                    references={references.skills}
                    stepFor={stepFor}
                    editor={editor}
                  />
                )}
                {editor.active && (
                  <div className={styles.sectionActions}>
                    {skillOptions.length ? (
                      <AcquisitionPicker
                        title="Acheter une compétence"
                        hint={`${remainingXp} XP disponibles`}
                        confirm="Acheter au rang 1"
                        options={skillOptions}
                        pending={editor.pending}
                        acquire={({ id }) => editor.buySkill(id)}
                      />
                    ) : (
                      <p>Toutes les compétences du catalogue sont acquises.</p>
                    )}
                  </div>
                )}
              </SheetSection>
            </>
          }
          abilities={
            <>
              <div className={styles.traitsBlock}>
                <div className={styles.traitColumns}>
                  <SheetSection title="Avantages" empty={!advantages.length} topic="advantage">
                    {advantages.length ? (
                      <EntryList entries={advantages} />
                    ) : (
                      <p className={styles.muted}>Aucun avantage acquis.</p>
                    )}
                  </SheetSection>
                  <SheetSection
                    title="Désavantages"
                    empty={!disadvantages.length}
                    topic="disadvantage"
                  >
                    {disadvantages.length ? (
                      <EntryList entries={disadvantages} />
                    ) : (
                      <p className={styles.muted}>Aucun désavantage acquis.</p>
                    )}
                    {disadvantageCredit < listedCredit && (
                      <p className={styles.ledgerNote}>
                        {disadvantageCredit} XP crédités à la création après application du plafond.
                      </p>
                    )}
                  </SheetSection>
                </div>
                {editor.active && (
                  <div className={styles.sectionActions}>
                    <TraitPicker id={id} editor={editor} />
                  </div>
                )}
              </div>

              {editor.freeAdditions.length > 0 && (
                <div className={`${styles.sectionActions} flex flex-wrap gap-2`}>
                  {editor.freeAdditions.map((item) => (
                    <button
                      type="button"
                      key={item.kind + item.id}
                      className={styles.actionButton}
                      disabled={editor.pending}
                      onClick={() => editor.removeFree(item)}
                    >
                      Retirer « {item.name} » du brouillon · {item.cost} XP
                    </button>
                  ))}
                </div>
              )}
              <div className={styles.trainingColumns}>
                <SheetSection title="Techniques" empty={!techniques.length} topic="technique">
                  {techniques.length ? (
                    <EntryList entries={techniques} />
                  ) : (
                    <p className={styles.muted}>Aucune technique acquise.</p>
                  )}
                  {freePicker("technique")}
                  <TechniquePicker editor={editor} rank={summary?.insightRank ?? 1} />
                </SheetSection>
                <SheetSection title="Katas" empty={!katas.length} topic="kata">
                  {katas.length ? (
                    <EntryList entries={katas} />
                  ) : (
                    <p className={styles.muted}>Aucun kata acquis.</p>
                  )}
                  {freePicker("kata")}
                  {editor.active && base.katas && (
                    <KataPicker
                      editor={editor}
                      schoolId={base.katas.access.schoolId}
                      remainingXp={remainingXp}
                    />
                  )}
                </SheetSection>
              </div>
            </>
          }
          combat={
            summary ? (
              <SheetSection
                id="sheet-combat"
                title="Combat"
                topic="combat"
                className={styles.combat}
              >
                <div className={styles.combatHeading}>
                  <CombatReferences />
                  {(effectiveAttributes.REFLEXES ?? 0) > 0 ? (
                    <InitiativePanel
                      id={id}
                      currentInitiative={character.currentInitiative}
                      reflexes={effectiveAttributes.REFLEXES ?? 0}
                      insightRank={summary.insightRank}
                      voidRing={summary.rings.VOID}
                      traits={base.traits}
                      skills={trained}
                      techniqueIds={[
                        ...character.startingTechniqueIds,
                        ...(editor.techniques?.learned ?? character.techniqueTraining.learned).map(
                          ({ id }) => id,
                        ),
                      ]}
                      kataIds={[
                        ...character.kataIds,
                        ...(preview?.katas ?? []).map(({ id }) => id),
                      ]}
                    />
                  ) : null}
                </div>
                <DefensePanel equipment={equipment} />
                <AttackTable
                  equipment={equipment}
                  catalog={equipmentCatalog}
                  cast={(sourceId) => {
                    const spell = character.spells.find((s) => s.id === sourceId);
                    const element = spell?.rings[0];
                    return spell && element ? (
                      <span className="inline-flex flex-wrap items-center gap-1">
                        <small>
                          {ringLabels[element]} · ND {getSpellTargetNumber(spell.masteryLevel)}
                        </small>
                        <CastButton
                          spell={spell}
                          element={element}
                          {...casting.roll(spell, element)}
                        />
                      </span>
                    ) : null;
                  }}
                />
                {summary.rings.EARTH && summary.attributes.STAMINA !== undefined && (
                  <HealthPanel
                    id={id}
                    earth={summary.rings.EARTH}
                    stamina={summary.attributes.STAMINA}
                    insightRank={summary.insightRank}
                    traits={character.traitSlugs}
                    wounds={character.wounds}
                    override={character.woundMultiplier}
                    campaign={character.campaign?.woundMultiplier}
                    disabled={editor.pending}
                  />
                )}
              </SheetSection>
            ) : (
              <SheetSection id="sheet-combat" title="Combat" topic="combat" empty>
                <p className={styles.muted}>Caractéristiques de combat indisponibles.</p>
              </SheetSection>
            )
          }
          spells={
            <SpellSection casting={casting} id={id} character={character} disabled={editor.pending}>
              {freePicker("spell")}
              <RankSpellPicker editor={editor} />
              {character.startingSpells && (
                <StartingSpellPicker
                  starting={character.startingSpells}
                  spells={spellCatalog}
                  honor={base.social.honor === null ? null : base.social.honor / 10}
                  knownSlugs={character.spells.map(({ slug }) => slug)}
                  editor={editor}
                />
              )}
            </SpellSection>
          }
          tattoos={
            <>
              <SheetSection
                title="Tatouages"
                topic="tattoo"
                empty={!editor.tattoos?.acquired.length}
              >
                {!editor.tattoos?.acquired.length && (
                  <p className={styles.muted}>Aucun tatouage acquis.</p>
                )}
                {freePicker("tattoo")}
                {editor.tattoos &&
                  (editor.tattoos.groups.length > 0 ||
                    editor.tattoos.acquired.length > 0 ||
                    editor.tattoos.incomplete) && (
                    <TattooList
                      editor={editor}
                      plan={editor.tattoos}
                      alert={
                        !!summary?.rings.EARTH &&
                        phoenixThreshold(
                          summary.rings.EARTH,
                          woundMultiplierSchema.parse(
                            character.woundMultiplier ??
                              character.campaign?.woundMultiplier ??
                              defaultWoundMultiplier,
                          ),
                          character.wounds,
                          character.traitSlugs,
                          character.voidPoints,
                        )
                      }
                    />
                  )}
              </SheetSection>
              <SheetSection title="Kihos" empty={!character.kihos.length} topic="kiho">
                {character.kihos.length ? (
                  <EntryList
                    entries={character.kihos.map((k) => ({
                      name: k.name,
                      variant: kihoDetails(k),
                      reference: k,
                    }))}
                  />
                ) : (
                  <p className={styles.muted}>Aucun kiho acquis.</p>
                )}
                {freePicker("kiho")}
                {editor.kihos && (
                  <div className={styles.sectionActions}>
                    <KihoPicker
                      readOnly={!editor.active}
                      plan={editor.kihos}
                      choices={editor.kihoChoices}
                      remainingXp={remainingXp}
                      pending={editor.pending}
                      onChange={editor.chooseKihos}
                    />
                  </div>
                )}
              </SheetSection>
            </>
          }
          equipment={
            <>
              <SheetSection title="Argent" topic="money">
                <MoneyPanel id={id} resources={allResources} />
              </SheetSection>
              <SheetSection
                title="Équipement et ressources"
                empty={!inventory.length && !resources.length}
                topic="equipment"
              >
                <EquipmentPanel
                  id={id}
                  equipment={equipment}
                  catalog={equipmentCatalog}
                  disabled={editor.pending}
                />
                {resources.length > 0 && (
                  <ul className={styles.ledger}>
                    {resources.map(({ name, amount }) => (
                      <li key={name}>
                        <span>{name}</span>
                        <span className={styles.quantity}>{amount}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </SheetSection>
            </>
          }
          background={
            <>
              <TwentyQuestions questions={questions} editor={editor} />

              <SheetSection title="Notes" empty={!editor.notes.trim()}>
                {editor.active ? (
                  <SheetTextarea
                    aria-label="Notes"
                    maxLength={characterNotesMaxLength}
                    value={editor.notes}
                    disabled={editor.pending}
                    onChange={(event) => editor.updateNotes(event.target.value)}
                  />
                ) : (
                  <p className={styles.notes}>{editor.notes.trim() || "Aucune note."}</p>
                )}
              </SheetSection>

              <SheetSection title="Sources du personnage" sources empty={!sources.length}>
                {!sources.length && <p className={styles.muted}>Aucune source renseignée.</p>}
                <ul>
                  {sources.map(({ name, sourcebook, page, endPage }, index) => (
                    <li key={`${name}-${index}`}>
                      <span>{name}</span>
                      <small>
                        {sourcebook}, p. {page}
                        {endPage ? `–${endPage}` : ""}
                      </small>
                    </li>
                  ))}
                </ul>
              </SheetSection>
            </>
          }
        />
      </article>
    </main>
  );

  const spendVoid = (character.voidPoints ?? 0) > 0 ? () => changeVoidPointsAction(id, -1) : null;
  return <SpendVoidContext value={spendVoid}>{sheet}</SpendVoidContext>;
}

function SheetTextarea({ value, ...props }: ComponentProps<"textarea"> & { value: string }) {
  return (
    <div className={styles.textareaSizing}>
      <div className={styles.sheetTextarea} aria-hidden="true">
        {/* The extra space retains a line when the text ends with a newline. */}
        {value + " "}
      </div>
      <textarea {...props} className={styles.sheetTextarea} value={value} />
    </div>
  );
}

function TwentyQuestions({
  questions,
  editor,
}: {
  questions: CharacterQuestion[];
  editor: ReturnType<typeof useSheetEditor>;
}) {
  return (
    <SheetSection
      title={`Jeu des ${questions.length} questions`}
      empty={!questions.some(({ position }) => editor.questionAnswers[position]?.trim())}
    >
      <dl className={styles.questions}>
        {questions.map(({ position, title, description }) => {
          const answer = editor.questionAnswers[position] ?? "";
          const titleId = `sheet-question-${position}`;
          return (
            <div key={position} data-answered={answer.trim().length > 0}>
              <dt id={titleId}>
                <SheetPopover
                  title={title}
                  label={
                    <span className={styles.skillLabel}>
                      <span>{title}</span>
                    </span>
                  }
                >
                  <Popover.Description>{description}</Popover.Description>
                </SheetPopover>
              </dt>
              <dd>
                {editor.active ? (
                  <SheetTextarea
                    aria-labelledby={titleId}
                    maxLength={editor.answerLimit(position)}
                    value={answer}
                    disabled={editor.pending}
                    onChange={(event) => editor.answerQuestion(position, event.target.value)}
                  />
                ) : (
                  <p className={styles.savedAnswer}>{answer}</p>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </SheetSection>
  );
}

function SkillTable({
  perception,
  armor,
  mounted,
  trained,
  voidRank,
  skills,
  effectiveAttributes,
  references,
  stepFor,
  editor,
}: {
  perception: number;
  skills: Summary["skills"];
  armor?: Gear;
  mounted: boolean;
  trained: readonly (DraftSkill & { rank: number })[];
  voidRank?: number;
  effectiveAttributes: Partial<Summary["attributes"]>;
  references: ReadonlyMap<string, CharacterEntryReference>;
  stepFor: StepFor;
  editor: ReturnType<typeof useSheetEditor>;
}) {
  return (
    <div
      className={skills.length ? styles.skillScroll : `${styles.skillScroll} hidden print:block`}
      tabIndex={0}
      role="region"
      aria-labelledby="sheet-skills"
    >
      <table className={styles.skillTable} aria-labelledby="sheet-skills">
        <thead>
          <tr>
            <th scope="col">
              <SheetHelp topic="skills">Compétence</SheetHelp>
            </th>
            <th scope="col" className={styles.skillNumber}>
              Rang
            </th>
            <th scope="col" className={styles.skillCategory}>
              Catégorie
            </th>
            <th scope="col" className={styles.specialization}>
              Spécialisations
            </th>
            <th scope="col" className={styles.skillAttribute}>
              Trait
            </th>
            <th scope="col" className={styles.skillNumber} title="Jet de base">
              Jet
            </th>
          </tr>
        </thead>
        <tbody>
          {skills.map(
            ({
              id: skillId,
              name,
              category,
              rank,
              schoolSkill,
              emphases,
              availableEmphases,
              openEmphasis,
              rolls,
            }) => {
              const skill = trained.find((s) => s.id === skillId);
              const contexts = skillContexts(
                skill?.slug ?? "",
                rank,
                trained.find((s) => s.slug === "hunting")?.rank,
              );
              const focus = skill?.slug === "iaijutsu" && !!voidRank;
              const healing = skill?.slug === "medicine" ? healingPool(rank) : null;
              return (
                <tr key={skillId ?? name}>
                  <th scope="row">
                    <SkillName
                      rank={rank}
                      masteries={skill?.masteries}
                      name={name}
                      reference={references.get(name)}
                      schoolSkill={schoolSkill}
                    />
                  </th>
                  <td className={styles.skillNumber}>
                    {skillId && !skill?.sourceRestricted ? (
                      <Stepper
                        label={name}
                        step={stepFor({ kind: "skill", skillId })}
                        disabled={editor.pending}
                      >
                        {rank}
                      </Stepper>
                    ) : (
                      rank
                    )}
                  </td>
                  <td className={styles.skillCategory}>
                    {category ? (
                      <SheetHelp topic={category}>{skillCategories[category]}</SheetHelp>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td
                    className={styles.specialization}
                    data-empty={!emphases.length && !editor.active}
                  >
                    {emphases.length ? (
                      emphases.join(" · ")
                    ) : (
                      <span className={styles.emptyEmphasis}>—</span>
                    )}
                    {skillId && !skill?.sourceRestricted && editor.active && (
                      <EmphasisControl
                        purchase={{
                          skillName: name,
                          allowCustom: openEmphasis,
                          choose: (choice) => editor.buyEmphasis(skillId, choice),
                        }}
                        options={availableEmphases}
                        disabled={editor.pending}
                      />
                    )}
                  </td>
                  <td className={styles.skillAttribute}>
                    {rolls.length
                      ? rolls.map(({ attribute }) => (
                          <div key={attribute}>{attributeLabels[attribute]}</div>
                        ))
                      : "—"}
                    {focus && <div>Vide</div>}
                    {healing && <div>Soins</div>}
                  </td>
                  <td className={styles.skillNumber}>
                    {rolls.length ? (
                      rolls.map(({ attribute, pool }) => (
                        <div key={attribute}>
                          {pool && pool.kept > 0 ? (
                            <DiceRoller
                              className={styles.roll}
                              label={`${name} · ${attributeLabels[attribute]}`}
                              modifier={attribute === "PERCEPTION" ? perception : 0}
                              tnIncrease={armorPenalty(
                                armor,
                                mounted,
                                skill?.slug ?? "",
                                attribute,
                              )}
                              hint={recoveryHint(skill?.slug ?? "", rank)}
                              pool={pool}
                              skillRank={rank}
                              contexts={contexts}
                              {...getSkillDiceOptions(rank)}
                            >
                              {poolLabel(pool, attribute === "PERCEPTION" ? perception : 0)}
                              <Dices size={15} aria-hidden="true" />
                            </DiceRoller>
                          ) : (
                            "—"
                          )}
                        </div>
                      ))
                    ) : (
                      <DiceRoller
                        label={name}
                        className={styles.roll}
                        choices={getSkillBaseRolls(
                          Object.values(ringTraits).flat(),
                          effectiveAttributes,
                          rank,
                        ).flatMap(({ attribute, pool }) =>
                          pool && pool.kept > 0
                            ? [
                                {
                                  label: attributeLabels[attribute],
                                  pool,
                                  modifier: attribute === "PERCEPTION" ? perception : 0,
                                },
                              ]
                            : [],
                        )}
                        skillRank={rank}
                        contexts={contexts}
                        {...getSkillDiceOptions(rank)}
                      >
                        <Dices size={15} aria-hidden="true" />
                      </DiceRoller>
                    )}
                    {healing && (
                      <div>
                        <SpendVoidContext value={null}>
                          <DiceRoller
                            className={styles.roll}
                            pool={healing}
                            explodeTens
                            rerollOnes={false}
                            label="Blessures soignées après réussite · p. 137"
                          >
                            {poolLabel(healing)} <Dices size={15} aria-hidden="true" />
                          </DiceRoller>
                        </SpendVoidContext>
                      </div>
                    )}
                    {focus && (
                      <div>
                        <DiceRoller
                          className={styles.roll}
                          skillRank={rank}
                          label="Iaijutsu · Concentration / Vide"
                          pool={{ rolled: rank + voidRank, kept: voidRank }}
                          contexts={focusContexts(rank)}
                          freeRaise={rank >= 5}
                          explodeTens
                          rerollOnes={emphases.includes("Concentration")}
                        >
                          {poolLabel({ rolled: rank + voidRank, kept: voidRank })}{" "}
                          <Dices size={15} aria-hidden="true" />
                        </DiceRoller>
                      </div>
                    )}
                  </td>
                </tr>
              );
            },
          )}
        </tbody>
      </table>
    </div>
  );
}

function RankRoll({
  label,
  rank,
  modifier,
}: {
  label: string;
  rank: number | undefined;
  modifier?: number;
}) {
  const pool = getRankPool(rank);
  if (!pool) return null;
  return (
    <DiceRoller
      className={styles.rankRoll}
      modifier={modifier}
      label={label}
      pool={pool}
      explodeTens
      rerollOnes={false}
    >
      <Dices size={16} aria-hidden="true" />
    </DiceRoller>
  );
}

function RingPanel({
  perception,
  id,
  summary,
  effectiveAttributes,
  voidPoints,
  stepFor,
  disabled,
}: {
  id: string;
  perception: number;
  effectiveAttributes: Partial<Summary["attributes"]>;
  summary: { attributes: Partial<Summary["attributes"]>; rings: Summary["rings"] };
  voidPoints: number | null;
  stepFor: StepFor;
  disabled: boolean;
}) {
  return (
    <SheetSection id="sheet-rings" title="Anneaux et Traits" topic="rings">
      <dl className={styles.ringGrid}>
        {ringDisplay.map(({ key, icon: Icon, color }) => (
          <div
            key={key}
            className={styles.ring}
            style={{ "--element-color": color } as CSSProperties}
          >
            <dt className={cinzel.className}>
              <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
              <SheetHelp topic={key}>{ringLabels[key]}</SheetHelp>
            </dt>
            <dd className={styles.ringRank}>
              {key === "VOID" ? (
                <Stepper
                  label="Anneau du Vide"
                  step={stepFor({ kind: "attribute", attribute: key })}
                  disabled={disabled}
                >
                  {summary.rings[key] ?? "—"}
                </Stepper>
              ) : (
                (summary.rings[key] ?? "—")
              )}
              <RankRoll label={ringLabels[key]} rank={summary.rings[key]} />
            </dd>
            <dd className={styles.ringTraits}>
              <dl>
                {key === "VOID" ? (
                  <div>
                    <dt>
                      <SheetHelp topic="voidPoints">Points de Vide</SheetHelp>
                    </dt>
                    <dd>
                      <VoidPoints id={id} value={voidPoints} disabled={disabled} />
                    </dd>
                  </div>
                ) : (
                  ringTraits[key].map((trait) => (
                    <div key={trait}>
                      <dt>
                        <SheetHelp topic={trait}>{attributeLabels[trait]}</SheetHelp>
                      </dt>
                      <dd>
                        <Stepper
                          label={attributeLabels[trait]}
                          step={stepFor({ kind: "attribute", attribute: trait })}
                          disabled={disabled}
                        >
                          {summary.attributes[trait] ?? "—"}
                        </Stepper>
                        <RankRoll
                          label={attributeLabels[trait]}
                          rank={effectiveAttributes[trait]}
                          modifier={trait === "PERCEPTION" ? perception : 0}
                        />
                      </dd>
                    </div>
                  ))
                )}
              </dl>
            </dd>
          </div>
        ))}
      </dl>
    </SheetSection>
  );
}

function spellCasting(
  id: string,
  character: Character,
  summary: Pick<Summary, "rings" | "insightRank"> | undefined,
  spellcraft?: number,
) {
  const { spellTraining, canUseSpellSlots, spellSlotUses } = character;
  const profile = spellTraining?.affinity ?? null;
  const schoolRank = spellTraining
    ? getCastingSchoolRank(spellTraining.step, summary?.insightRank)
    : null;
  const slotCapacity = (ring: keyof typeof ringLabels) =>
    getSpellSlotCapacity(canUseSpellSlots ? character.summary?.rings[ring] : undefined);
  function roll(spell: Character["spells"][number], element: keyof typeof ringLabels) {
    const cost: DiceRollCost = {
      label: "Emplacement à dépenser",
      options: getSpellSlotReserves(element).map((ring) => ({
        id: ring,
        label: ringLabels[ring],
        remaining: Math.max(
          0,
          (slotCapacity(ring) ?? 0) - spellSlotUses.filter((slot) => slot.ring === ring).length,
        ),
        spend: (useVoid) =>
          spendSpellCastAction(id, { spellId: spell.id, element, slotRing: ring, useVoid }),
      })),
    };
    const pool = getSpellCastingPool(
      summary?.rings[element],
      schoolRank,
      profile && getSpellAffinityModifier(profile, element, spell.tradition),
      spellcraft,
    );
    return { pool, cost, ...spellCombatBonuses(character.combatActions, spell.keywords) };
  }
  return { schoolRank, profile, slotCapacity, roll };
}

function SpellSection({
  casting,
  id,
  character: { spells, unresolvedSpells, canUseSpellSlots, spellSlotUses },
  disabled,
  children,
}: {
  id: string;
  character: Character;
  casting: ReturnType<typeof spellCasting>;
  disabled: boolean;
  children?: ReactNode;
}) {
  if (!canUseSpellSlots && !spellSlotUses.length && !spells.length && !unresolvedSpells.length) {
    return (
      <SheetSection title="Sorts" topic="spell" empty>
        {children}
        <p className={styles.muted}>Aucun sort connu.</p>
      </SheetSection>
    );
  }
  const { profile, slotCapacity } = casting;
  const ringName = (ring: keyof typeof ringLabels | null | undefined, none: string) =>
    ring === null ? none : ring === undefined ? "Non renseignée" : ringLabels[ring];
  const sortedSpells = [...spells].sort(compareSpells);
  const elements = orderSpellElements(ringDisplay, profile)
    .map((element) => ({
      ...element,
      entries: sortedSpells.filter(({ rings }) => rings.includes(element.key)),
      usedPositions: spellSlotUses
        .filter(({ ring }) => ring === element.key)
        .map(({ position }) => position),
    }))
    .filter(
      ({ entries, usedPositions }) =>
        canUseSpellSlots || entries.length > 0 || usedPositions.length > 0,
    );
  const spellGroups = elements.filter(({ entries }) => entries.length > 0);
  const unclassified = sortedSpells.filter(({ rings }) => !rings.length);
  const hasUnclassified = unclassified.length > 0 || unresolvedSpells.length > 0;

  return (
    <SheetSection
      title="Sorts"
      empty={!sortedSpells.length && !hasUnclassified && !spellSlotUses.length}
      topic="spell"
    >
      {children}
      <dl className={styles.spellAffinities}>
        <div>
          <dt>Affinité</dt>
          <dd>
            {profile?.mahoAffinity ? "Mahō hors Vide" : ringName(profile?.affinity, "Aucune")}
          </dd>
        </div>
        <div>
          <dt>Faiblesse</dt>
          <dd>
            {ringName(profile?.deficiency, "Aucune")}
            {profile?.mahoAffinity && profile.deficiency && " (hors mahō)"}
          </dd>
        </div>
      </dl>
      {elements.length > 0 && (
        <section className={styles.slotPanel}>
          <header>
            <h3 className={cinzel.className}>Emplacements de sorts</h3>
            <ResetSpellSlots id={id} disabled={disabled || !spellSlotUses.length} />
          </header>
          <div className={styles.slotGrid}>
            {elements.map(({ key, color, usedPositions }) => (
              <div key={key} style={{ "--element-color": color } as CSSProperties}>
                <SpellSlots
                  id={id}
                  ring={key}
                  capacity={slotCapacity(key)}
                  usedPositions={usedPositions}
                  disabled={disabled}
                />
              </div>
            ))}
          </div>
        </section>
      )}
      <div className={styles.printSlots}>
        <h3>Emplacements par élément</h3>
        <dl>
          {elements.map(({ key, usedPositions }) => (
            <div key={key}>
              <dt>{ringLabels[key]}</dt>
              <dd>
                {spellSlotPositions(slotCapacity(key), usedPositions).map((position) => (
                  <span key={position}>{usedPositions.includes(position) && "×"}</span>
                ))}
                {slotCapacity(key) === null && "Capacité indisponible"}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {!sortedSpells.length && !hasUnclassified && (
        <p className={styles.muted}>Aucun sort connu.</p>
      )}
      {spellGroups.length > 0 && (
        <div className={styles.spellElements}>
          {spellGroups.map(({ key, icon: Icon, color, entries }) => {
            const universal = universalSpellSlugs.flatMap((slug) =>
              entries.filter((spell) => spell.slug === slug),
            );
            const otherSpells = entries.filter(({ slug }) => !universalSpellSlugs.includes(slug));
            const levels = [...new Set(otherSpells.map(({ masteryLevel }) => masteryLevel))];
            const renderSpell = (spell: Character["spells"][number]) => (
              <SpellRow key={spell.id} spell={spell} element={key} {...casting.roll(spell, key)} />
            );
            return (
              <div
                key={key}
                className={styles.spellElement}
                style={{ "--element-color": color } as CSSProperties}
              >
                <h3 className={cinzel.className}>
                  <Icon size={18} aria-hidden="true" />
                  {ringLabels[key]}
                </h3>
                {universal.length > 0 && (
                  <div className={`${styles.spellLevel} ${styles.universalSpells}`}>
                    <h4>Sorts universels</h4>
                    <ul className={styles.ledger}>{universal.map(renderSpell)}</ul>
                  </div>
                )}
                {levels.map((level) => (
                  <div key={level} className={styles.spellLevel}>
                    <h4>Maîtrise {level}</h4>
                    <ul className={styles.ledger}>
                      {otherSpells
                        .filter(({ masteryLevel }) => masteryLevel === level)
                        .map(renderSpell)}
                    </ul>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
      {hasUnclassified && (
        <div className={styles.spellUnclassified}>
          <h3>Élément non renseigné</h3>
          {unclassified.length > 0 && (
            <ul className={styles.ledger}>
              {unclassified.map((spell) => (
                <SpellRow key={spell.id} spell={spell} pool={null} />
              ))}
            </ul>
          )}
          {unresolvedSpells.length > 0 && (
            <>
              <p className={styles.muted}>
                Niveau de maîtrise et jet indisponibles pour ces sorts.
              </p>
              <ul className={styles.ledger}>
                {unresolvedSpells.map((spell) => (
                  <li key={spell.name}>
                    <SpellName {...spell} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {(sortedSpells.length > 0 || hasUnclassified) && (
        <div className={styles.spellTexts}>
          <h2 className={cinzel.className}>Descriptions des sorts</h2>
          {spellGroups.map(({ key, entries }) => (
            <SpellDescriptions key={key} title={ringLabels[key]} spells={entries} />
          ))}
          {hasUnclassified && (
            <SpellDescriptions title="Élément non renseigné" spells={unclassified}>
              {unresolvedSpells.length > 0 && <EntryList entries={unresolvedSpells} />}
            </SpellDescriptions>
          )}
        </div>
      )}
    </SheetSection>
  );
}

function SpellDescriptions({
  title,
  spells,
  children,
}: {
  title: string;
  spells: Character["spells"];
  children?: ReactNode;
}) {
  return (
    <section>
      <h3>{title}</h3>
      <EntryList
        entries={spells.map(({ name, masteryLevel, reference }) => ({
          name: `Maîtrise ${masteryLevel} · ${name}`,
          reference,
        }))}
      />
      {children}
    </section>
  );
}

type SpellRollProps = Partial<ReturnType<typeof spellCombatBonuses>> & {
  spell: Character["spells"][number];
  element?: keyof typeof ringLabels;
  pool: ReturnType<typeof getSpellCastingPool>;
  cost?: DiceRollCost;
};

function SpellName({ name, reference }: Pick<SheetEntry, "name" | "reference">) {
  return (
    <SheetPopover
      modal
      title={name}
      triggerClassName={`${styles.skillTrigger} ${styles.spellName}`}
      popupClassName={styles.spellPopup}
      label={
        <span className={styles.skillLabel}>
          <span>{name}</span>
        </span>
      }
    >
      <Popover.Description>
        {reference?.description.trim() || "Description indisponible dans le catalogue."}
      </Popover.Description>
      <EntrySource source={reference?.source} />
    </SheetPopover>
  );
}

function SpellRow(props: SpellRollProps) {
  const { name, masteryLevel, reference } = props.spell;
  return (
    <li className={styles.spellRow}>
      <SpellName name={name} reference={reference} />
      <span className={styles.spellTarget}>ND {getSpellTargetNumber(masteryLevel)}</span>
      <CastButton {...props} />
    </li>
  );
}

function CastButton({
  spell: { name, masteryLevel },
  element,
  pool,
  cost,
  contexts,
  freeRaise,
}: SpellRollProps) {
  const target = getSpellTargetNumber(masteryLevel);
  return pool && element && cost ? (
    <DiceRoller
      className={styles.roll}
      label={`${name} · ${ringLabels[element]} · ND ${target}`}
      pool={pool}
      cost={cost}
      contexts={contexts}
      freeRaise={freeRaise}
      explodeTens
      rerollOnes={false}
    >
      {poolLabel(pool)}
      <Dices size={15} aria-hidden="true" />
    </DiceRoller>
  ) : (
    <span className={styles.muted}>
      <span aria-hidden="true">—</span>
      <span className="sr-only">Jet indisponible</span>
    </span>
  );
}

function EntryList({ entries }: { entries: SheetEntry[] }) {
  return (
    <ul className={`${styles.ledger} ${styles.referenceLedger}`}>
      {entries.map((entry, index) => (
        <li key={`${entry.name}-${index}`}>
          <EntryDisclosure {...entry} />
        </li>
      ))}
    </ul>
  );
}

function referencedEntries(
  names: string[] = [],
  references: ReadonlyMap<string, CharacterEntryReference>,
): SheetEntry[] {
  return names.map((name) => ({ name, reference: references.get(name) }));
}

function EntrySource({ source }: Pick<CharacterEntryReference, "source">) {
  if (!source) return null;
  return (
    <small>
      {source.sourcebook}, p. {source.page}
      {source.endPage && source.endPage !== source.page ? `–${source.endPage}` : ""}
    </small>
  );
}

function IdentityName({
  name,
  description,
  source,
}: {
  name: string;
  description: string | null;
  source?: CharacterEntryReference["source"];
}) {
  if (!description?.trim()) return <span>{name}</span>;
  return (
    <SheetPopover title={name} label={<span className={styles.helpLabel}>{name}</span>}>
      <Popover.Description>{description.trim()}</Popover.Description>
      <EntrySource source={source} />
    </SheetPopover>
  );
}

function SkillName({
  rank,
  masteries = [],
  name,
  reference,
  schoolSkill,
}: {
  name: string;
  reference?: CharacterEntryReference;
  schoolSkill: boolean;
  rank: number;
  masteries?: DraftSkill["masteries"];
}) {
  const label = (
    <span className={styles.skillLabel}>
      {schoolSkill && (
        <>
          <GraduationCap size={15} aria-hidden="true" />
          <span className="sr-only">Compétence d’école · </span>
        </>
      )}
      <span>{name}</span>
    </span>
  );
  const description = reference?.description.trim();
  const abilities = getSkillMasteries(masteries, 10).sort((a, b) => a.rank - b.rank);
  return (
    <SheetPopover label={label} title={name}>
      {schoolSkill && <small>Compétence d’école</small>}
      {description && <Popover.Description>{description}</Popover.Description>}
      <ol className={styles.masteries} aria-label="Capacités de maîtrise">
        {abilities.map((ability) => (
          <li key={ability.rank} data-active={rank >= ability.rank}>
            <strong>
              Rang {ability.rank} · {rank >= ability.rank ? "Acquise" : "À venir"}
            </strong>
            <span>
              {ability.description} <small>p. {ability.sourcePage}</small>
            </span>
          </li>
        ))}
      </ol>
      <EntrySource source={reference?.source} />
    </SheetPopover>
  );
}

function EntryDisclosure({ name, reference, xpDelta, acquisitionNote, variant }: SheetEntry) {
  const sign = xpDelta && xpDelta > 0 ? "+" : xpDelta && xpDelta < 0 ? "−" : "";
  return (
    <details className={styles.entry}>
      <summary>
        <span>{name}</span>
        {xpDelta !== undefined && (
          <span className={styles.entryXp}>
            {xpDelta === null ? "XP indéterminés" : `${sign}${Math.abs(xpDelta)} XP`}
          </span>
        )}
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className={styles.entryText}>
        {variant && <p className="font-medium">{variant}</p>}
        <p>{reference?.description.trim() || "Description indisponible dans le catalogue."}</p>
        {acquisitionNote && <p>En campagne · {acquisitionNote}</p>}
        <EntrySource source={reference?.source} />
      </div>
    </details>
  );
}
