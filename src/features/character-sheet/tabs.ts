import {
  Award,
  Backpack,
  ChartNoAxesColumn,
  Flower2,
  ScrollText,
  Sparkles,
  Swords,
} from "lucide-react";

export const tabs = [
  ["characteristics", "Caractéristiques", ChartNoAxesColumn],
  ["abilities", "Avantages et techniques", Award],
  ["combat", "Combat", Swords],
  ["spells", "Sorts", Sparkles],
  ["tattoos", "Tatouages et kihos", Flower2],
  ["equipment", "Équipement", Backpack],
  ["background", "Background", ScrollText],
] as const;
