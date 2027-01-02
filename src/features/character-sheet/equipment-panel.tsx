import { equipmentFacts } from "@/features/catalog/equipment-details";
import { Rule, Amount, ActionRow, EffectControls, Damage } from "./combat-actions";
import { summonedWeapon, type DirectAction } from "@/rules-engine/combat-actions";
import { movement } from "@/rules-engine/masteries";
import { useState, useTransition, type ReactNode, Fragment } from "react";
import { ChevronDown, Dices, Shield, Swords, Plus } from "lucide-react";
import { DiceRoller, SpendVoidContext } from "@/components/dice-roller";
import {
  categoryLabels,
  effectLabels,
  type Equipment,
  type Attack,
} from "@/rules-engine/equipment-schema";
import {
  attackItems,
  availableWeapons,
  equipmentList,
  defense,
  weaponRolls,
  type Gear,
  type InventoryItem,
  type CombatStats,
  type Stance,
  type Roll,
} from "@/rules-engine/equipment";
import { equipmentAction } from "./actions";
import { EquipmentEditor, skillLabel, traits } from "./equipment-editor";
import { SheetHelp, SheetPopover } from "./sheet-help";
import sheet from "./character-sheet.module.css";
import styles from "./equipment.module.css";

type Props = {
  id: string;
  equipment: ReturnType<typeof useSheetEquipment>;
  catalog: Equipment[];
  disabled: boolean;
};
const modes = {
  MELEE: "Mêlée",
  RANGED: "À distance",
  BOW: "Tir",
  UNARMED: "Mains nues",
  THROWN: "Lancer",
  KAMA: "Lame",
  WEIGHT: "Lest",
  CRESCENT_BLADE: "Lame en croissant",
  SHIELD: "Bouclier",
};
function modeName(a: Attack) {
  return modes[a.variant ?? a.type];
}

type Cast = (id: string) => ReactNode;
function Group({ children }: { children: ReactNode }) {
  return (
    <tbody className={styles.group}>
      <tr>
        <th colSpan={6}>{children}</th>
      </tr>
    </tbody>
  );
}
export function AttackTable({
  equipment,
  catalog,
  cast,
}: Pick<Props, "equipment" | "catalog"> & { cast: Cast }) {
  const { items, stats, summary, mounted } = equipment;
  const weapons = availableWeapons(items);
  const training = stats.training;
  const direct = training?.actions.filter((a): a is DirectAction => !("target" in a)) ?? [];
  const hands = weapons.find((w) => w.id === "unarmed");
  const groups = [
    ["spell", "Sorts"],
    ["kiho", "Kihos"],
    ["other", "Autres capacités"],
  ] as const;
  return (
    <div className={styles.attacks}>
      <div className={styles.attackHeading}>
        <h3 id="sheet-attacks">
          <Swords size={16} /> Attaques
        </h3>
        <select
          aria-label="Situation pour les jets d’attaque et de compétence"
          value={mounted ? "mounted" : "foot"}
          onChange={(event) => equipment.mount(event.target.value === "mounted")}
        >
          <option value="foot">À pied</option>
          <option value="mounted">À cheval</option>
        </select>
      </div>
      {weapons.length || direct.length ? (
        <div
          className={sheet.skillScroll}
          role="region"
          aria-labelledby="sheet-attacks"
          tabIndex={0}
        >
          <table aria-labelledby="sheet-attacks">
            <thead>
              <tr>
                <th scope="col">Action</th>
                <th scope="col">Compétence</th>
                <th scope="col">Trait</th>
                <th scope="col" aria-label="Spécialisation">
                  <abbr title="Spécialisation">Spéc.</abbr>
                </th>
                <th scope="col">Attaque / Sort</th>
                <th scope="col">Dégâts</th>
              </tr>
            </thead>
            {!!weapons.length && <Group>Armes et mains nues</Group>}
            {weapons.map((item) => (
              <Rolls
                key={item.id + ":" + item.profile?.slug}
                table
                cast={cast}
                inventory={items}
                item={item}
                catalog={catalog}
                stats={stats}
                armor={summary.armor}
                mounted={mounted}
              />
            ))}
            {training &&
              groups.map(([kind, title]) => {
                const rows = direct.filter((a) => a.kind === kind);
                return (
                  rows.length > 0 && (
                    <Fragment key={kind}>
                      <Group>{title}</Group>
                      {rows.map((a) => {
                        if ("weapon" in a) {
                          const weapon = summonedWeapon(a, catalog);
                          return weapon ? (
                            <Rolls
                              key={a.id}
                              table
                              inventory={items}
                              item={weapon}
                              catalog={catalog}
                              stats={stats}
                              armor={summary.armor}
                              mounted={mounted}
                              source={a}
                              cast={cast}
                            />
                          ) : null;
                        }
                        return a.kind === "kiho" &&
                          (a.damage === "star" || a.damage === "taint") ? (
                          hands ? (
                            <Rolls
                              key={a.id}
                              table
                              inventory={items}
                              item={hands}
                              catalog={catalog}
                              stats={stats}
                              armor={summary.armor}
                              mounted={mounted}
                              source={a}
                              cast={cast}
                            />
                          ) : null
                        ) : (
                          <ActionRow
                            key={a.id}
                            action={a}
                            stats={stats}
                            training={training}
                            cast={cast}
                          />
                        );
                      })}
                    </Fragment>
                  )
                );
              })}
          </table>
        </div>
      ) : (
        <p>Aucune attaque disponible.</p>
      )}
    </div>
  );
}

function Rolls({
  table = false,
  source,
  cast,
  inventory,
  item,
  catalog,
  stats,
  armor,
  mounted,
}: {
  table?: boolean;
  source?: DirectAction;
  cast?: Cast;
  inventory: Gear[];
  item: Gear;
  catalog: Equipment[];
  stats: CombatStats;
  armor?: Gear;
  mounted: boolean;
}) {
  const kiho = source?.kind === "kiho" ? source : undefined;
  const summoned = source?.damage === "summon";
  const [values, setValues] = useState<Record<string, number>>({});
  const [taint, setTaint] = useState(0);
  const [index, setIndex] = useState(0);
  const mode = item.attacks[index] ?? item.attacks[0];
  const [trait, setTrait] = useState(0);
  const [arrowId, setArrow] = useState("willow-leaf");
  const [selected, set] = useState<string[]>([]);
  const [distance, setDistance] = useState("");
  const arrow = catalog.find((x) => x.slug === arrowId);
  const result = weaponRolls(item, mode, stats, {
    inventory,
    values,
    summoned,
    taintDice: kiho?.damage === "taint" ? taint : 0,
    attribute: mode.attributes[trait],
    mounted,
    armor,
    arrow,
    selected,
    moved: selected.includes("move"),
    largeTarget: selected.includes("large"),
    meleeRange: selected.includes("close"),
    distance: Number(distance),
  });
  function toggle(key: string, label: string) {
    return (
      <label key={key}>
        <input
          type="checkbox"
          checked={selected.includes(key)}
          onChange={(e) =>
            set(e.target.checked ? [...selected, key] : selected.filter((x) => x !== key))
          }
        />{" "}
        {label}
      </label>
    );
  }
  function button(title: string, r: Roll | null) {
    if (!r)
      return <span>{title} · vérifiez les traits et le nombre de dés à lancer et à garder.</span>;
    return (
      <DiceRoller
        combat
        hungryBlade={r === result.damage && result.action.hungry}
        {...(r === result.attack
          ? {
              skillRank: result.rank,
              contexts: result.contexts,
              armorMultiplier: result.multiplier,
              tnIncrease: result.tn,
            }
          : {})}
        pool={r.pool}
        modifier={r.modifier}
        explodeTens={r.explodeTens}
        explodeNines={r.explodeNines}
        rerollOnes={r.rerollOnes}
        afterCombatRoll={() =>
          set((previous) =>
            previous.filter(
              (key) =>
                key === "offHand" ||
                key === "schoolRank" ||
                key.startsWith("l5r-") ||
                (r === result.attack && ["large", "move", "firstRound"].includes(key)),
            ),
          )
        }
        label={(kiho?.name ?? item.name) + " · " + title}
        className={table ? sheet.roll : styles.primary}
      >
        {table ? <Dices size={15} aria-hidden="true" /> : title + " · "}
        {r.notation}
      </DiceRoller>
    );
  }
  const damage = button("Dégâts", result.damage);
  const damageControl =
    result.fixed !== null ? (
      <strong>{result.fixed} Blessure</strong>
    ) : result.voidDamage ? (
      damage
    ) : (
      <SpendVoidContext value={null}>{damage}</SpendVoidContext>
    );
  const blocked =
    stats.stance === "defense" || (stats.stance === "fullDefense" && !result.action.boar)
      ? "Posture défensive"
      : stats.stance === "fullAttack" && !["MELEE", "UNARMED"].includes(mode.type)
        ? "Attaque totale · mêlée uniquement"
        : result.tooWeak
          ? "Force minimale requise : " + mode.minimumStrength
          : result.beyond
            ? "Hors de portée"
            : null;
  const modeControl = item.attacks.length > 1 && (
    <select
      aria-label="Mode d’attaque"
      value={index}
      onChange={(e) => {
        setIndex(Number(e.target.value));
        setTrait(0);
        set([]);
        setDistance("");
      }}
    >
      {item.attacks.map((a, i) => (
        <option key={i} value={i}>
          {modeName(a)}
        </option>
      ))}
    </select>
  );
  const traitControl = mode.attributes.length > 1 && (
    <select
      aria-label="Trait d’attaque"
      value={trait}
      onChange={(e) => setTrait(Number(e.target.value))}
    >
      {mode.attributes.map((t, i) => (
        <option key={t} value={i}>
          {traits[t]}
        </option>
      ))}
    </select>
  );
  const options = (
    <>
      {summoned &&
        stats.training?.castingRank &&
        (result.rank === 0 || ["kenjutsu", "heavy-weapons"].includes(mode.skillSlug)) &&
        toggle("schoolRank", "Utiliser le rang d’école (" + stats.training.castingRank + ")")}
      {kiho?.damage === "taint" && (
        <Amount label="Souillure de la cible" value={taint} set={setTaint} />
      )}
      {stats.training && (
        <EffectControls
          training={stats.training}
          effects={result.action.effects}
          automatic={result.action.automatic}
          selected={selected}
          set={set}
          values={values}
          setValue={(id, n) => setValues({ ...values, [id]: n })}
          mounted={mounted}
          cast={cast}
        />
      )}
      {mode.type === "BOW" && (
        <>
          <label>
            Flèche{" "}
            <select value={arrowId} onChange={(e) => setArrow(e.target.value)}>
              {catalog
                .filter((x) => x.category === "AMMUNITION")
                .map((x) => (
                  <option key={x.id} value={x.slug}>
                    {x.name} · {x.rules?.damage?.rolled}g{x.rules?.damage?.kept}
                  </option>
                ))}
            </select>
          </label>
          {arrow && (
            <small>
              {arrow.specialRules} · Livre de base, p. {arrow.sourcePageStart}
            </small>
          )}
          {toggle("close", "Cible à portée de mêlée (−10)")}
        </>
      )}
      {result.range > 0 && (
        <label>
          Portée {result.range} pieds · distance{" "}
          <input
            type="number"
            min={0}
            value={distance}
            placeholder="0"
            onChange={(e) => setDistance(e.target.value)}
          />{" "}
          pieds
        </label>
      )}
      {mode.mountedAfterMoveDamage && toggle("move", "Immédiatement après un mouvement")}
      {mode.skillSlug === "polearms" &&
        result.rank >= 5 &&
        toggle("large", "Cible montée ou nettement plus grande (+1g0)")}
      {attackItems(item, inventory).flatMap((source) =>
        source.custom?.effects.map(
          (e, i) =>
            e.conditional &&
            !["armor", "reduction"].includes(e.target) &&
            toggle(source.id + ":" + i, e.label + " · " + effectLabels[e.target] + " " + e.value),
        ),
      )}
      {result.ready && <small>{result.ready}</small>}
      {result.grapple && (
        <small>Lutte possible · ignore le bonus d’armure pour la saisie (p. 88–89)</small>
      )}
      {result.rank === 0 && !selected.includes("schoolRank") && (
        <small>Sans formation · les 10 n’explosent pas à l’attaque. Aucune Augmentation.</small>
      )}
      {mode.type === "MELEE" &&
        item.profile?.rules?.size &&
        (result.ignoreOffHand ? (
          <small>Main non directrice sans malus</small>
        ) : (
          toggle("offHand", "Main non directrice")
        ))}
      {mode.skillSlug === "spears" &&
        result.rank >= 3 &&
        mode.type === "MELEE" &&
        toggle("firstRound", "Premier round")}
      {result.ignoredReduction > 0 && <span>Réduction ignorée · {result.ignoredReduction}</span>}
      {result.tn > 0 && <strong>ND d’attaque +{result.tn}</strong>}
      {result.multiplier !== undefined && <span>Bonus d’armure adverse × {result.multiplier}</span>}
      {result.penalty > 0 && <span>Distance · −{result.penalty}g0</span>}
    </>
  );
  const weaponName =
    summoned && source
      ? source.name
      : !item.equipmentId && item.profile
        ? item.profile.name
        : item.name;
  if (table)
    return (
      <tbody>
        <tr>
          <th scope="row">
            {source && !summoned ? (
              <Rule action={source} />
            ) : (
              <SheetPopover
                modal
                title={weaponName}
                label={
                  <span className={sheet.skillLabel}>
                    <span>{weaponName}</span>
                  </span>
                }
                popupClassName={styles.rule}
              >
                {source && (
                  <>
                    <p>{source.description}</p>
                    <small>
                      {source.book}, p. {source.page}
                      {source.endPage && "–" + source.endPage}
                    </small>
                  </>
                )}
                {item.profile && (
                  <>
                    <p>{item.profile.description}</p>
                    <p>{item.profile.specialRules}</p>
                    <small>
                      Livre de base, p. {item.profile.sourcePageStart}
                      {item.profile.sourcePageEnd && "–" + item.profile.sourcePageEnd}
                    </small>
                    {item.profile.groupRules && (
                      <p>
                        {item.profile.groupRules} · p. {item.profile.groupSourcePageStart}
                      </p>
                    )}
                    {item.profile.sourceNote}
                  </>
                )}
                {item.custom?.description && <p>{item.custom.description}</p>}
                {item.notes && <p>{item.notes}</p>}
              </SheetPopover>
            )}{" "}
            {summoned && source?.frequency && <small>{source.frequency}</small>}
            {modeControl}
          </th>
          <td>
            {skillLabel(mode.skillSlug)} {result.rank}
          </td>
          <td>
            {result.action.attackStat !== undefined
              ? mode.skillSlug === "heavy-weapons"
                ? "Force "
                : "Air "
              : traitControl || traits[result.attribute]}{" "}
            {result.action.attackStat ?? stats.attributes[result.attribute]}
          </td>
          <td className={styles.emphasis}>{result.hasEmphasis ? "Oui" : "Non"}</td>
          {blocked ? (
            <td colSpan={2}>{blocked}</td>
          ) : (
            <>
              <td className={styles.attackRoll}>
                {summoned && source && (
                  <>
                    {cast?.(source.id)}
                    <br />
                    Attaque{" "}
                  </>
                )}{" "}
                {button("Attaque", result.attack)}
              </td>
              <td className={styles.damageRoll}>
                {damageControl}
                {kiho?.damage === "star" && stats.training && (
                  <>
                    {" "}
                    + <Damage action={kiho} training={stats.training} />
                  </>
                )}
              </td>
            </>
          )}
        </tr>
        <tr className={styles.options}>
          <td colSpan={6}>
            <div className={styles.actions}>{options}</div>
          </td>
        </tr>
      </tbody>
    );
  return (
    <div className={styles.rolls}>
      <div className={styles.actions}>
        {modeControl}
        <strong>
          {skillLabel(mode.skillSlug)} {result.rank} / {traits[result.attribute]}{" "}
          {stats.attributes[result.attribute]}
        </strong>
        {traitControl}
        {mode.type !== "UNARMED" && mode.damage && "rolled" in mode.damage && (
          <span>
            VD {mode.damage.rolled}g{mode.damage.kept}
          </span>
        )}
        {mode.bowStrength && <span>Force de l’arc {mode.bowStrength}</span>}
      </div>
      {options}
      {blocked ? (
        <strong>{blocked}</strong>
      ) : (
        <div className={styles.actions}>
          {button("Attaque", result.attack)}
          {damageControl}
        </div>
      )}
    </div>
  );
}

export function useSheetEquipment(
  inventory: InventoryItem[],
  catalog: Equipment[],
  stats: CombatStats,
) {
  const [mounted, mount] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [mountedStance, setMountedStance] = useState(false);
  const [stance, setStance] = useState<Stance>("attack");
  const [fullDefenseRoll, setRoll] = useState<number>();
  stats = { ...stats, stance, fullDefenseRoll };
  const items = equipmentList(inventory, catalog);
  const onFoot = defense(items, stats, false, selected);
  const onHorse = defense(items, stats, true, selected);
  const summary = mountedStance ? onHorse : onFoot;
  return {
    items,
    stats,
    summary,
    onFoot,
    onHorse,
    mounted,
    mount,
    mountedStance,
    setMountedStance,
    selected,
    setSelected,
    setRoll,
    changeStance(next: Stance) {
      setStance(next);
      setRoll(undefined);
    },
  };
}

function DefenseValue({ foot, horse }: { foot: number | null; horse: number | null }) {
  if (foot === horse) return <b>{foot ?? "—"}</b>;
  return (
    <span className={styles.defenseValues}>
      <span>
        <b>{foot ?? "—"}</b> à pied
      </span>{" "}
      /{" "}
      <span>
        <b>{horse ?? "—"}</b> à cheval
      </span>
    </span>
  );
}

export function DefensePanel({ equipment }: Pick<Props, "equipment">) {
  const {
    items,
    summary,
    mounted,
    onFoot,
    onHorse,
    selected,
    setSelected,
    stats,
    changeStance,
    setRoll,
  } = equipment;
  const [terrain, setTerrain] = useState(0);
  const [hidden, setHidden] = useState(false);
  const rank = (slug: string) => stats.skills.find((s) => s.slug === slug)?.rank ?? 0;
  const unavailable = stats.stance === "fullAttack" && !onHorse.fullAttackAllowed;
  const move =
    stats.water && !mounted
      ? movement(stats.water, rank("athletics"), terrain, hidden ? rank("stealth") : undefined)
      : null;
  return (
    <div className={styles.defense}>
      <div className={styles.bar}>
        <strong>
          <Shield size={17} /> <SheetHelp topic="armorTn">ND d’armure</SheetHelp>{" "}
          <DefenseValue foot={onFoot.tn} horse={unavailable ? null : onHorse.tn} />
        </strong>
        <strong>
          <SheetHelp topic="reduction">Réduction</SheetHelp>{" "}
          <DefenseValue foot={onFoot.reduction} horse={onHorse.reduction} />
        </strong>
        {unavailable && <small>Attaque totale indisponible à cheval.</small>}
        <label>
          <input
            type="checkbox"
            checked={equipment.mountedStance}
            onChange={(event) => {
              equipment.setMountedStance(event.target.checked);
              if (event.target.checked && unavailable) changeStance("attack");
            }}
          />
          À cheval
        </label>
        <label className={styles.stance}>
          Posture actuelle{" "}
          <select value={stats.stance} onChange={(e) => changeStance(e.target.value as Stance)}>
            <option value="attack">Attaque</option>
            <option value="fullAttack" disabled={!summary.fullAttackAllowed}>
              Attaque totale{!summary.fullAttackAllowed && " (Équitation 3 requise)"}
            </option>
            <option value="defense">Défense</option>
            <option value="fullDefense">Défense totale (Esquive)</option>
          </select>
        </label>
        {!!summary.fanBonus && <span>Éventail · ND +{summary.fanBonus}</span>}
        {!!summary.stanceBonus && (
          <span>
            Posture · ND {summary.stanceBonus > 0 ? "+" : ""}
            {summary.stanceBonus}
          </span>
        )}
        {stats.stance === "fullDefense" && summary.defensePool && (
          <>
            <DiceRoller
              combat
              pool={summary.defensePool}
              label="Défense / Réflexes"
              className={sheet.roll}
              skillRank={summary.defenseRank}
              explodeTens={summary.defenseRank > 0}
              rerollOnes={false}
              onRoll={setRoll}
            >
              <Dices size={15} /> Défense / Réflexes {stats.fullDefenseRoll ?? "à lancer"}
            </DiceRoller>
            {stats.fullDefenseRoll !== undefined && (
              <button type="button" onClick={() => setRoll(undefined)}>
                Effacer le jet
              </button>
            )}
            <small>
              {summary.canKeepDefense
                ? "Jet conservable si la posture est maintenue."
                : "Relancez à chaque tour."}
              {summary.simpleAction && " Une action simple hors attaque est permise."}
            </small>
          </>
        )}
        {(stats.stance === "defense" || stats.stance === "fullDefense") && (
          <small>Attaques interdites dans cette posture.</small>
        )}
      </div>
      {move && (
        <details className={styles.movement}>
          <summary>Déplacements à pied · {move.maximum} pieds maximum par round</summary>
          <div className={styles.actions}>
            <label>
              Terrain{" "}
              <select value={terrain} onChange={(event) => setTerrain(Number(event.target.value))}>
                <option value={0}>Normal</option>
                <option value={1}>Modéré</option>
                <option value={2}>Difficile</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={hidden}
                onChange={(event) => setHidden(event.target.checked)}
              />{" "}
              En Discrétion
            </label>
            <span>
              Action simple · {summary.simpleAction ? move.simple + " pieds" : "impossible"}
            </span>
            <span>Action gratuite · {move.free ? move.free + " pieds" : "impossible"}</span>
            {!!move.extra && (
              <small>
                Athlétisme · +{move.extra} pieds sur un déplacement par round, dans la limite du
                maximum.
              </small>
            )}
            {stats.stance === "fullAttack" && (
              <small>
                Attaque totale · +5 pieds sur un déplacement vers l’ennemi, dans la limite du
                maximum.
              </small>
            )}
          </div>
        </details>
      )}
      {summary.armor && (
        <small>
          {summary.armor.name}
          {summary.armor.profile?.specialRules && " · " + summary.armor.profile.specialRules}
        </small>
      )}
      {items
        .filter((i) => i.equipped)
        .flatMap((item) =>
          item.custom?.effects.map((e, i) => {
            const key = item.id + ":" + i;
            return (
              e.conditional &&
              ["armor", "reduction"].includes(e.target) && (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={selected.includes(key)}
                    onChange={(ev) =>
                      setSelected(
                        ev.target.checked ? [...selected, key] : selected.filter((x) => x !== key),
                      )
                    }
                  />{" "}
                  {e.label} · {effectLabels[e.target]} {e.value}
                </label>
              )
            );
          }),
        )}
    </div>
  );
}

export function EquipmentPanel({ id, equipment, catalog, disabled }: Props) {
  const [editing, edit] = useState<Gear | null | undefined>();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const { items, stats, summary, mounted, setSelected } = equipment;
  function change(input: unknown) {
    setError("");
    start(async () => {
      try {
        const result = await equipmentAction(id, input);
        if (result.error) setError(result.error);
        else {
          edit(undefined);
          setSelected([]);
        }
      } catch {
        setError("Enregistrement impossible. Réessayez.");
      }
    });
  }
  const locked = pending || disabled;
  return (
    <div className={styles.panel} id="equipement">
      <button
        disabled={locked}
        onClick={() => {
          setError("");
          edit(null);
        }}
      >
        <Plus size={16} /> Ajouter un objet
      </button>
      {error && editing === undefined && <p role="alert">{error}</p>}
      <small id="equipment-hint">
        Toutes les armes de l’inventaire apparaissent dans la section Combat. Seule l’armure cochée
        ajoute son bonus au ND d’armure.
      </small>
      <table className={styles.inventory} aria-label="Équipement" aria-describedby="equipment-hint">
        <thead>
          <tr>
            <th scope="col" className={styles.equipped}>
              Équipé
            </th>
            <th scope="col">Objet</th>
          </tr>
        </thead>
        {Object.entries(categoryLabels).map(([category, title]) => {
          const entries = items.filter((item) => item.category === category);
          if (!entries.length) return null;
          return (
            <tbody key={category}>
              <tr>
                <th scope="rowgroup" colSpan={2} className={styles.category}>
                  {title}
                </th>
              </tr>
              {entries.map((item) => {
                const { profile: p, custom } = item;
                const armor = custom?.armor ?? p?.rules;
                const facts =
                  p && (category === "ARMOR" || category === "WEAPON" || category === "AMMUNITION")
                    ? equipmentFacts(
                        p,
                        (p.rules?.attacks ?? []).map(({ skillSlug: slug }) => ({
                          slug,
                          name: skillLabel(slug),
                        })),
                      )
                    : {};
                const pair = !item.equipmentId && p;
                const permanent = item.id === "unarmed";
                const name = pair ? p.name + " · " + item.name : item.name;
                return (
                  <tr key={item.id + ":" + p?.slug}>
                    <td className={styles.equipped}>
                      {permanent ? (
                        "—"
                      ) : (
                        <input
                          type="checkbox"
                          aria-label={
                            pair
                              ? "Équiper la paire " + item.name + " (" + p.name + ")"
                              : "Équiper " + name
                          }
                          checked={item.equipped}
                          disabled={locked}
                          onChange={(event) =>
                            change({ action: "equip", id: item.id, equipped: event.target.checked })
                          }
                        />
                      )}
                    </td>
                    <td>
                      <details className={styles.entry}>
                        <summary>
                          <span className={styles.itemLabel}>
                            <b>
                              {name}
                              {item.quantity > 1 && <small> × {item.quantity}</small>}
                            </b>
                            {custom && <small>Personnel</small>}
                            {category === "ARMOR" && (
                              <small>
                                ND +
                                {(mounted ? p?.rules?.mountedArmorTnBonus : undefined) ??
                                  armor?.armorTnBonus}{" "}
                                · Réduction {armor?.reduction}
                              </small>
                            )}
                            {!p && !custom && <small>À identifier</small>}
                          </span>
                          <ChevronDown size={14} aria-hidden="true" />
                        </summary>
                        <div className={styles.content}>
                          {Object.entries(facts).map(([label, value]) => (
                            <p key={label}>
                              <strong>{label}</strong> · {value}
                            </p>
                          ))}
                          {item.attacks.length > 0 && (
                            <Rolls
                              inventory={items}
                              item={item}
                              catalog={catalog}
                              stats={stats}
                              armor={summary.armor}
                              mounted={mounted}
                            />
                          )}
                          {p && (
                            <>
                              <small>
                                {p.name} · Livre de base p. {p.sourcePageStart}
                                {p.sourcePageEnd ? "–" + p.sourcePageEnd : ""}
                                {p.priceText && " · " + p.priceText}
                              </small>
                              <p>{p.description}</p>
                              {p.specialRules && (
                                <p>
                                  <b>Règles spéciales · </b>
                                  {p.specialRules}
                                </p>
                              )}
                              {p.groupRules && (
                                <details>
                                  <summary>
                                    Règles de la catégorie · p. {p.groupSourcePageStart}
                                  </summary>
                                  <p>{p.groupRules}</p>
                                </details>
                              )}
                              {p.sourceNote && <small>{p.sourceNote}</small>}
                              {p.rules?.options && (
                                <ul className={styles.pack}>
                                  {p.rules.options.map((o) => (
                                    <li key={o.slug}>{o.name}</li>
                                  ))}
                                </ul>
                              )}
                            </>
                          )}
                          {!p && !custom && (
                            <p>
                              Choisissez un modèle ou décrivez cet objet pour compléter sa fiche.
                            </p>
                          )}
                          {custom?.description && <p>{custom.description}</p>}
                          {custom?.effects.map((e, i) => (
                            <small key={i}>
                              {e.label} · {effectLabels[e.target]} {e.value > 0 ? "+" : ""}
                              {e.value} · {e.conditional ? "sur activation" : "automatique"}
                            </small>
                          ))}
                          {item.notes && <p>{item.notes}</p>}
                          {!permanent && (
                            <div className={styles.actions}>
                              <button
                                disabled={locked}
                                onClick={() => {
                                  setError("");
                                  edit(item);
                                }}
                              >
                                {pair
                                  ? "Modifier la paire"
                                  : p || custom
                                    ? "Modifier"
                                    : "Identifier"}
                              </button>
                              <button
                                disabled={locked}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      "Retirer « " + item.name + " » de cet inventaire ?",
                                    )
                                  )
                                    change({ action: "remove", id: item.id });
                                }}
                              >
                                {pair ? "Retirer la paire" : "Retirer"}
                              </button>
                            </div>
                          )}
                        </div>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
      {editing !== undefined && (
        <EquipmentEditor
          item={editing}
          catalog={catalog}
          pending={pending}
          error={error}
          close={() => {
            edit(undefined);
            setError("");
          }}
          save={(item) => change({ action: "save", id: editing?.id ?? null, item })}
        />
      )}
    </div>
  );
}
