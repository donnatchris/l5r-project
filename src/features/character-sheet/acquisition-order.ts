type Ranked = { name: string } & (
  { masteryLevel: number } | { schoolRank: number } | { rank: number | null }
);

function rankOf(item: Ranked) {
  if ("masteryLevel" in item) return item.masteryLevel;
  return "schoolRank" in item ? item.schoolRank : item.rank;
}

export function compareByRank(a: Ranked, b: Ranked) {
  const first = rankOf(a) ?? Infinity;
  const second = rankOf(b) ?? Infinity;
  return first === second ? a.name.localeCompare(b.name, "fr") : first - second;
}

export function rankHeading(item: Ranked, previous?: Ranked) {
  const rank = rankOf(item);
  if (previous && rankOf(previous) === rank) return null;
  if (rank === null) return "Rang non renseigné";
  return "masteryLevel" in item ? `Maîtrise ${rank}` : `Rang ${rank}`;
}
