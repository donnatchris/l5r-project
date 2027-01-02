import type { Equipment } from "@/rules-engine/equipment-schema";
import { attributeLabels } from "../character-builder/components/fields";

const modes = {
  MELEE: "Mêlée",
  THROWN: "Lancer",
  BOW: "Tir",
  RANGED: "À distance",
  UNARMED: "Mains nues",
  KAMA: "Lame",
  WEIGHT: "Lest",
  CRESCENT_BLADE: "Lame en croissant",
  SHIELD: "Bouclier",
};
const terms: Record<string, string> = {
  SMALL: "Petite",
  MEDIUM: "Moyenne",
  LARGE: "Grande",
  PEASANT: "Paysanne",
  SAMURAI: "Samurai",
  NINJA: "Ninja",
};

export function equipmentFacts(profile: Equipment, skills: { slug: string; name: string }[]) {
  const r = profile.rules;
  const facts: Record<string, string> = {};
  if (profile.aliases?.length) facts["Autres noms"] = profile.aliases.join(", ");
  if (!r) return facts;
  if (r.size) facts.Taille = terms[r.size] ?? r.size;
  if (r.keywords?.length) facts["Mots-clés"] = r.keywords.map((k) => terms[k] ?? k).join(", ");
  if (r.armorTnBonus !== undefined)
    facts["ND d’armure"] =
      r.mountedArmorTnBonus === undefined
        ? `+${r.armorTnBonus}`
        : `+${r.armorTnBonus} à pied · +${r.mountedArmorTnBonus} à cheval`;
  if (r.reduction !== undefined) facts["Réduction"] = String(r.reduction);
  if (r.damage) facts["Dégâts"] = `${r.damage.rolled}k${r.damage.kept}`;
  if (r.armorBonusMultiplier !== undefined)
    facts["Bonus d’armure adverse"] = "× " + r.armorBonusMultiplier;
  if (r.rangeMultiplier) facts["Portée"] = "× " + r.rangeMultiplier.toLocaleString("fr");
  if (r.hoursPerFlask) facts["Autonomie"] = r.hoursPerFlask + " h par flacon";
  if (r.arrowCapacity) facts["Capacité"] = r.arrowCapacity + " flèches";
  if (r.uses) facts.Utilisations = String(r.uses);
  const upkeep = r.approximateMonthlyUpkeep;
  if (upkeep)
    facts["Entretien mensuel estimé"] = upkeep.amount + " " + upkeep.currency.toLowerCase();
  if (r.options) facts[`Paquetage · ${r.choose} choix`] = r.options.map((o) => o.name).join(", ");
  for (const a of r.attacks ?? []) {
    const d = a.damage;
    const damage =
      d &&
      ("fixedWounds" in d
        ? `${d.fixedWounds} blessures`
        : `Dégâts ${d.addAttribute ? "Force + " : ""}${d.rolled}k${d.kept}`);
    const moved = a.mountedAfterMoveDamage;
    const penalty = a.attackTnIncreaseWithoutMove;
    const modifier = a.attackTnModifier;
    facts[modes[a.variant ?? a.type]] = [
      (skills.find((s) => s.slug === a.skillSlug)?.name ?? a.skillSlug) +
        " / " +
        a.attributes.map((t) => attributeLabels[t]).join(" ou "),
      damage,
      moved &&
        `À cheval après un mouvement · Dégâts ${moved.addAttribute ? "Force + " : ""}${moved.rolled}k${moved.kept}`,
      penalty &&
        `Sans mouvement · ND d’attaque +${penalty.onFoot} à pied ou +${penalty.mounted} à cheval`,
      modifier &&
        `ND d’attaque +${modifier.increase} ${modifier.condition === "MOUNTED" ? "à cheval" : "à pied"}`,
      a.reloadAction === "FREE" && "Rechargement en action gratuite",
      a.explodeTens === false && "Dégâts sans relance des 10 par défaut",
      a.strengthLimitedByArcher &&
        "Dégâts de la flèche + Force de l’arc limitée par celle de l’archer",
      a.bowStrength && `Force de l’arc ${a.bowStrength}`,
      a.minimumStrength && `Force minimale ${a.minimumStrength}`,
      a.rangeFeet && `Portée ${a.rangeFeet} pieds`,
      a.armorBonusMultiplier && `Bonus d’armure adverse × ${a.armorBonusMultiplier}`,
      a.damageByRank
        ?.map(({ rank, damage }) => `Rang ${rank} · ${damage.rolled}k${damage.kept}`)
        .join(", "),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return facts;
}
