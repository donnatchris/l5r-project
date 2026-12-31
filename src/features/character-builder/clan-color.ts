const colors: Record<string, string> = {
  "crab-clan": "#648dce",
  "crane-clan": "#9de0ff",
  "dragon-clan": "#71c47f",
  "lion-clan": "#efbd4a",
  "mantis-clan": "#46bfa6",
  "phoenix-clan": "#ff8b42",
  "scorpion-clan": "#ed5258",
  "unicorn-clan": "#be93fa",
  "spider-clan": "#a1a1b3",
  "badger-clan": "#947961",
  "bat-clan": "#9f88c7",
  "boar-clan": "#be7546",
  "dragonfly-clan": "#81bfbe",
  "falcon-clan": "#b3bf73",
  "fox-clan": "#e26f3d",
  "hare-clan": "#dec6be",
  "monkey-clan": "#d99b60",
  "oriole-clan": "#f2ad40",
  "ox-clan": "#bc6864",
  "snake-clan": "#9fbe50",
  "sparrow-clan": "#c89e7f",
  "tortoise-clan": "#80aa8a",
  "centipede-clan": "#e87c68",
  "wasp-clan": "#efd751",
  "imperial-families": "#80d6ad",
  "brotherhood-of-shinsei": "#eca14b",
  ronin: "#bfb5a5",
};

export function clanColor(clan?: { slug: string; primaryColor?: string | null }) {
  return clan?.primaryColor || (clan && colors[clan.slug]) || "#e3c28a";
}
