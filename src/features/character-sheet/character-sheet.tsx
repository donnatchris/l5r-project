"use client";

import {
  ArrowLeft,
  Award,
  Crown,
  ScrollText,
  Sparkles,
  Sun,
  Swords,
  ChevronDown,
  CircleDot,
  Flame,
  GraduationCap,
  Mountain,
  Plus,
  Waves,
  Wind,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { cinzel } from "@/app/fonts";
import type {
  CharacterEntryReference,
  readCharacter,
} from "@/features/character-builder/character-service";
import { attributeLabels, ringLabels } from "@/features/character-builder/components/fields";
import { ringTraits } from "@/rules-engine/creation/character-rules";
import { getSkillBaseRolls } from "@/rules-engine/creation/skill-rules";
import type { SheetDraftBase, Step } from "@/rules-engine/progression/sheet-draft";

import { PurchaseControl, Stepper, VoidPoints } from "./edit-controls";
import { SheetEditToolbar, useSheetEditor } from "./sheet-editor";
import { SheetLink } from "./sheet-navigation";
import type { StepTarget } from "./schemas";
import styles from "./character-sheet.module.css";
import { PrintButton } from "./print-button";

type Character = Omit<
  NonNullable<Awaited<ReturnType<typeof readCharacter>>>,
  "honor" | "glory" | "status" | "draftTraining" | "rankPricingTraits" | "updatedAt"
>;
type StepFor = (target: StepTarget) => ((delta: Step) => void) | undefined;
type Summary = NonNullable<Character["summary"]>;
type SheetEntry = {
  name: string;
  reference?: CharacterEntryReference;
  xpDelta?: number | null;
  acquisitionNote?: string | null;
  variant?: string;
  schoolSkill?: boolean;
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

const socialScoreFormat = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function CharacterSheet({
  id,
  character,
  base,
  revision,
}: {
  id: string;
  character: Character;
  base: SheetDraftBase;
  revision: string;
}) {
  const {
    affiliation,
    familyProfile,
    initialSchool,
    equipment,
    resources,
    traits,
    disadvantageCredit,
    references,
    sources,
    notes,
  } = character;
  const editor = useSheetEditor(id, base, revision);
  const preview = editor.preview;
  const stepFor: StepFor = (target) =>
    editor.active ? (delta) => editor.step(target, delta) : undefined;
  const social = preview?.social ?? base.social;
  const remainingXp = preview?.remainingXp ?? character.remainingXp;
  const attributes = preview?.attributes ?? character.summary?.attributes;
  const effectiveAttributes = { ...attributes };
  for (const attribute of character.weaknesses) {
    if (effectiveAttributes[attribute] !== undefined) effectiveAttributes[attribute]--;
  }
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
  const acquiredIds = new Set(summary?.skills.map(({ id }) => id));
  const skillOptions = editor.catalog.filter(({ id }) => !acquiredIds.has(id));
  const name = character.name || "Personnage sans nom";
  const headingName = editor.active ? editor.name.trim() || name : name;
  const { accent, seal } = affiliationSeals.get(affiliation?.slug ?? "") ?? { accent: "#9b8a73" };
  const socialStats = [
    { label: "Honneur", score: "honor", icon: Award },
    { label: "Gloire", score: "glory", icon: Sun },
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
  const training = [
    { title: "Techniques", entries: referencedEntries(summary?.techniques, references.techniques) },
    { title: "Katas", entries: referencedEntries(summary?.katas, references.katas) },
    { title: "Sorts", entries: referencedEntries(summary?.spells, references.spells) },
  ].filter(({ entries }) => entries.length > 0);
  const hasEquipment = equipment.length > 0 || resources.length > 0;

  return (
    <main className={styles.page} style={{ "--clan-accent": accent } as CSSProperties}>
      <div className={styles.toolbar}>
        <SheetLink href="/personnages" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          Mes personnages
        </SheetLink>
        <div className={styles.toolbarActions}>
          <PrintButton />
          <SheetEditToolbar editor={editor} />
        </div>
      </div>

      <article className={styles.sheet} aria-labelledby="character-name">
        <header className={styles.identity}>
          <div className={styles.identityContent}>
            {seal && (
              <span className={styles.clanSeal} lang="ja" aria-hidden="true">
                {seal}
              </span>
            )}
            <div className={styles.identityText}>
              <div className={styles.clan}>
                <p className={styles.affiliation}>{affiliation?.name ?? "Sans affiliation"}</p>
                {summary && <p className={styles.insightRank}>Rang {summary.insightRank}</p>}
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
              {(familyProfile || initialSchool) && (
                <dl className={styles.lineage}>
                  {familyProfile && (
                    <div>
                      <dt>Famille</dt>
                      <dd>{familyProfile.family.name}</dd>
                    </div>
                  )}
                  {initialSchool && (
                    <div>
                      <dt>École</dt>
                      <dd>{character.currentSchool ?? initialSchool.name}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          </div>
        </header>

        <dl className={styles.stats}>
          {socialStats.map(({ label, score, icon: Icon }) => (
            <div key={score}>
              <dt>
                <Icon aria-hidden="true" />
                {label}
              </dt>
              <dd>
                <Stepper
                  label={label}
                  step={stepFor({ kind: "social", score })}
                  disabled={editor.pending}
                >
                  {social[score] === null ? "—" : socialScoreFormat.format(social[score] / 10)}
                </Stepper>
              </dd>
            </div>
          ))}
          {summary && (
            <div>
              <dt>
                <ScrollText aria-hidden="true" />
                Réputation
              </dt>
              <dd>{summary.insight}</dd>
            </div>
          )}
          <div>
            <dt>
              <Sparkles aria-hidden="true" />
              XP restants
            </dt>
            <dd className={remainingXp < 0 ? styles.negativeXp : undefined}>
              <Stepper label="XP restants" step={stepFor({ kind: "xp" })} disabled={editor.pending}>
                {remainingXp}
              </Stepper>
            </dd>
          </div>
          <div>
            <dt>
              <Swords aria-hidden="true" />
              XP dépensés
            </dt>
            <dd>{preview?.spentXp ?? character.spentXp ?? "—"}</dd>
          </div>
        </dl>

        <div className={styles.folio}>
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
          {summary && (
            <RingPanel
              id={id}
              summary={summary}
              voidPoints={character.voidPoints}
              stepFor={stepFor}
              disabled={editor.pending}
            />
          )}

          {summary && (
            <section className={styles.skills} aria-labelledby="sheet-skills">
              <h2 id="sheet-skills" className={cinzel.className}>
                Compétences
              </h2>
              <SkillTable
                skills={summary.skills}
                references={references.skills}
                stepFor={stepFor}
                editor={editor}
              />
              {editor.active && (
                <div className={styles.sectionActions}>
                  <PurchaseControl
                    purchase={{ kind: "buySkill", choose: editor.buySkill }}
                    options={skillOptions}
                    disabled={editor.pending}
                  />
                </div>
              )}
            </section>
          )}

          <div className={styles.traitsBlock}>
            <div className={styles.traitColumns}>
              <LedgerSection title="Avantages">
                {advantages.length ? (
                  <EntryList entries={advantages} />
                ) : (
                  <p className={styles.muted}>Aucun avantage acquis.</p>
                )}
              </LedgerSection>
              <LedgerSection title="Désavantages">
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
              </LedgerSection>
            </div>
            {editor.active && (
              <div className={styles.sectionActions}>
                <SheetLink
                  href={`/personnages/${id}/progression`}
                  className={styles.actionButton}
                  aria-disabled={editor.pending || undefined}
                  onClick={(event) => {
                    if (editor.pending) event.preventDefault();
                  }}
                >
                  <Plus size={16} aria-hidden="true" />
                  Ajouter un avantage ou un désavantage
                </SheetLink>
              </div>
            )}
          </div>

          {training.length > 0 && (
            <div className={styles.trainingColumns}>
              {training.map(({ title, entries }) => (
                <LedgerSection key={title} title={title}>
                  <EntryList entries={entries} />
                </LedgerSection>
              ))}
            </div>
          )}

          {hasEquipment && (
            <LedgerSection title="Équipement et ressources">
              <ul className={styles.ledger}>
                {equipment.map(({ name, quantity }, index) => (
                  <li key={`item-${name}-${index}`}>
                    <span>{name}</span>
                    {quantity > 1 && <span className={styles.quantity}>× {quantity}</span>}
                  </li>
                ))}
                {resources.map(({ name, amount }) => (
                  <li key={`resource-${name}`}>
                    <span>{name}</span>
                    <span className={styles.quantity}>{amount}</span>
                  </li>
                ))}
              </ul>
            </LedgerSection>
          )}

          {notes && (
            <LedgerSection title="Notes">
              <p className={styles.notes}>{notes}</p>
            </LedgerSection>
          )}

          {sources.length > 0 && (
            <details className={styles.sources}>
              <summary>
                Sources du personnage
                <ChevronDown size={16} aria-hidden="true" />
              </summary>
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
            </details>
          )}
        </div>
      </article>
    </main>
  );
}

function SkillTable({
  skills,
  references,
  stepFor,
  editor,
}: {
  skills: Summary["skills"];
  references: ReadonlyMap<string, CharacterEntryReference>;
  stepFor: StepFor;
  editor: ReturnType<typeof useSheetEditor>;
}) {
  if (!skills.length) return <p className={styles.muted}>Aucune compétence acquise.</p>;

  return (
    <div className={styles.skillScroll} tabIndex={0} role="region" aria-labelledby="sheet-skills">
      <table className={styles.skillTable} aria-labelledby="sheet-skills">
        <thead>
          <tr>
            <th scope="col">Compétence</th>
            <th scope="col" className={styles.skillNumber}>
              Rang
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
              rank,
              schoolSkill,
              emphases,
              availableEmphases,
              openEmphasis,
              rolls,
            }) => (
              <tr key={skillId ?? name}>
                <th scope="row">
                  <EntryDisclosure
                    name={name}
                    reference={references.get(name)}
                    schoolSkill={schoolSkill}
                  />
                </th>
                <td className={styles.skillNumber}>
                  {skillId ? (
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
                <td
                  className={styles.specialization}
                  data-empty={!emphases.length && !editor.active}
                >
                  {emphases.length ? (
                    emphases.join(" · ")
                  ) : (
                    <span className={styles.emptyEmphasis}>—</span>
                  )}
                  {skillId && editor.active && (
                    <PurchaseControl
                      purchase={{
                        kind: "emphasis",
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
                </td>
                <td className={styles.skillNumber}>
                  {rolls.length
                    ? rolls.map(({ attribute, pool }) => (
                        <div key={attribute}>
                          {pool ? (
                            <span className={styles.roll}>
                              {pool.rolled}g{pool.kept}
                            </span>
                          ) : (
                            "—"
                          )}
                        </div>
                      ))
                    : "—"}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

function RingPanel({
  id,
  summary,
  voidPoints,
  stepFor,
  disabled,
}: {
  id: string;
  summary: { attributes: Partial<Summary["attributes"]>; rings: Summary["rings"] };
  voidPoints: number | null;
  stepFor: StepFor;
  disabled: boolean;
}) {
  return (
    <section className={styles.rings} aria-labelledby="sheet-rings">
      <h2 id="sheet-rings" className={cinzel.className}>
        Anneaux et traits
      </h2>
      <dl className={styles.ringGrid}>
        {ringDisplay.map(({ key, icon: Icon, color }) => (
          <div
            key={key}
            className={styles.ring}
            style={{ "--element-color": color } as CSSProperties}
          >
            <dt className={cinzel.className}>
              <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
              {ringLabels[key]}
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
            </dd>
            <dd className={styles.ringTraits}>
              <dl>
                {key === "VOID" ? (
                  <div>
                    <dt>Points de Vide</dt>
                    <dd>
                      <VoidPoints id={id} value={voidPoints} disabled={disabled} />
                    </dd>
                  </div>
                ) : (
                  ringTraits[key].map((trait) => (
                    <div key={trait}>
                      <dt>{attributeLabels[trait]}</dt>
                      <dd>
                        <Stepper
                          label={attributeLabels[trait]}
                          step={stepFor({ kind: "attribute", attribute: trait })}
                          disabled={disabled}
                        >
                          {summary.attributes[trait] ?? "—"}
                        </Stepper>
                      </dd>
                    </div>
                  ))
                )}
              </dl>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function LedgerSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.ledgerSection}>
      <h2 className={cinzel.className}>{title}</h2>
      {children}
    </section>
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

function EntryDisclosure({
  name,
  reference,
  xpDelta,
  acquisitionNote,
  variant,
  schoolSkill,
}: SheetEntry) {
  const source = reference?.source;
  const sign = xpDelta && xpDelta > 0 ? "+" : xpDelta && xpDelta < 0 ? "−" : "";
  return (
    <details className={styles.entry}>
      <summary>
        <span className={schoolSkill ? styles.schoolSkill : undefined}>
          {schoolSkill && (
            <span title="Compétence d’école">
              <GraduationCap size={15} aria-hidden="true" />
              <span className="sr-only">Compétence d’école</span>
            </span>
          )}
          {name}
        </span>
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
        {source && (
          <small>
            {source.sourcebook}, p. {source.page}
            {source.endPage && source.endPage !== source.page ? `–${source.endPage}` : ""}
          </small>
        )}
      </div>
    </details>
  );
}
