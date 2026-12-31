export type InitiativeInput = {
  reflexes: number;
  insightRank: number;
  voidRing: number;
  skills: readonly { slug: string; rank: number }[];
  traits: readonly { trait: { slug: string }; choices: Record<string, unknown> }[];
  techniqueIds: string[];
  kataIds: string[];
};

// Core Rulebook, pp. 77–78, 81. Reflexes already includes Weakness (p. 162).
export const initiativeVoidBonus = 10;

export function getInitiative(input: InitiativeInput, selected: string[] = []) {
  const { reflexes, insightRank, voidRing, skills, traits, techniqueIds, kataIds } = input;
  const has = (slug: string) => techniqueIds.includes("l5r-4e-core-" + slug);
  const rank = (slug: string) => skills.find((s) => s.slug === slug)?.rank ?? 0;
  const options: { id: string; label: string }[] = [];
  function choose(id: string, label: string) {
    options.push({ id, label });
    return selected.includes(id);
  }
  const useKata =
    kataIds.includes("l5r-4e-core-kata-balance-the-elements-style") &&
    choose("balance", "Équilibre des éléments actif · Vide au lieu de Réflexes (p. 259)");
  const base = useKata ? voidRing : reflexes;
  let rolled = base + insightRank;
  let kept = base;
  let modifier = 0;
  const details = [
    `${useKata ? "Vide" : "Réflexes"} ${base} + rang de Réputation ${insightRank} (p. 81)`,
  ];
  if (traits.some((t) => t.trait.slug === "inner-gift" && t.choices.gift === "foresight")) {
    rolled++;
    details.push("Prévoyance +1g0 (p. 151)");
  }
  if (has("bayushi-bushi-school-the-way-of-the-scorpion")) {
    rolled++;
    kept++;
    details.push("La Voie du Scorpion +1g1 (p. 126)");
  }
  if (has("kakita-bushi-school-the-way-of-the-crane")) {
    const bonus = 2 * rank("iaijutsu");
    modifier += bonus;
    details.push(`La Voie de la Grue +${bonus} (p. 109)`);
  }
  if (has("tsuruchi-archer-school-always-be-ready")) {
    modifier += 3;
    details.push("Toujours prêt +3 (p. 122)");
  }
  if (rank("battle") >= 5) {
    modifier += rank("battle");
    details.push(`Art de la guerre +${rank("battle")} (p. 139)`);
  }
  if (rank("polearms") >= 3 && choose("polearms", "Arme d’hast au premier round +5 (p. 142)"))
    modifier += 5;
  if (
    has("morito-bushi-school-legacy-of-the-four-winds") &&
    choose("mounted", "Morito à cheval +1g0 (p. 224)")
  )
    rolled++;
  if (
    has("utaku-battle-maiden-the-void-of-war") &&
    choose("utaku", "Le Vide de la guerre · initiative +5 au lieu du ND d’armure (p. 132)")
  )
    modifier += 5;
  if (
    has("ichiro-bushi-school-return-the-strike") &&
    choose("ichiro", "Rendre le coup −20 pour l’escarmouche (p. 216)")
  )
    modifier -= 20;
  const reminders: string[] = [];
  if (traits.some((t) => t.trait.slug === "quick"))
    reminders.push(
      `Rapide · Si vous n’avez pas agi en premier, vous pouvez ajouter vos Réflexes (+${reflexes}) en Réactions pour les rounds suivants (p. 152).`,
    );
  if (traits.some((t) => t.trait.slug === "leadership"))
    reminders.push(
      "Commandement · En Réactions, accordez à un allié +1g1 et votre rang d’école jusqu’aux prochaines Réactions (p. 151).",
    );
  if (kataIds.includes("l5r-4e-core-kata-breath-of-wind-style"))
    reminders.push(
      "Souffle du vent · +2 à chaque phase de Réactions, cumulatif jusqu’à la fin du kata (p. 259).",
    );
  if (has("morito-bushi-school-the-blade-upon-the-wind"))
    reminders.push(
      "La Lame portée par le vent · Une fois par escarmouche, dépensez un point de Vide pour copier une initiative, puis perdez 5 à chaque phase de Réactions (p. 224).",
    );
  if (has("suzume-bushi-school-all-things-in-time"))
    reminders.push(
      "Chaque chose en son temps · Avant le premier tour du round, vous pouvez sacrifier 5 d’initiative pour +1g0 aux attaques et dégâts du round (p. 225).",
    );
  const extra = Math.max(0, rolled - 10);
  const converted = Math.min(Math.floor(extra / 2), Math.max(0, 10 - kept));
  kept += converted;
  if (kept >= 10) modifier += 2 * (extra - 2 * converted + kept - 10);
  if (extra) details.push("Limite de dix dés (p. 77)");
  return {
    pool: { rolled: Math.min(rolled, 10), kept: Math.min(kept, 10) },
    modifier,
    options,
    details,
    reminders,
  };
}
