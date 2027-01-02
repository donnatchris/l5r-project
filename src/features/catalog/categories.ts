import {
  BookOpen,
  ScrollText,
  Swords,
  Landmark,
  Users,
  Flag,
  Feather,
  Sun,
  Moon,
  Flower2,
  Brush,
  Backpack,
} from "lucide-react";
export const tileClass =
  "flex cursor-pointer items-center justify-center gap-3 rounded-lg border p-5 font-serif text-xl hover:border-primary hover:bg-primary/5 focus-visible:ring-2 sm:flex-col";
export const kinds = [
  {
    kind: "spell",
    slug: "sorts",
    plural: "Sorts",
    label: "Sort",
    icon: ScrollText,
    title: "Choisir un sort",
  },
  {
    kind: "tattoo",
    slug: "tatouages",
    plural: "Tatouages",
    label: "Tatouage",
    icon: Brush,
    title: "Choisir un tatouage",
  },
  {
    kind: "kiho",
    slug: "kihos",
    plural: "Kiho",
    label: "Kiho",
    icon: Flower2,
    title: "Choisir un kiho",
  },
  {
    kind: "kata",
    slug: "katas",
    plural: "Katas",
    label: "Kata",
    icon: Swords,
    title: "Choisir un kata",
  },
  {
    kind: "technique",
    slug: "techniques",
    plural: "Techniques",
    label: "Technique",
    icon: BookOpen,
    title: "Choisir une technique",
  },
] as const;

export const sections = [
  {
    title: "Origines",
    entries: [
      { slug: "clans", plural: "Clans et affiliations", icon: Flag },
      { slug: "familles", plural: "Familles", icon: Users },
      { slug: "ecoles", plural: "Écoles", icon: Landmark },
    ],
  },
  {
    title: "Compétences et traits",
    entries: [
      { slug: "competences", plural: "Compétences", icon: Feather },
      { slug: "avantages", plural: "Avantages", icon: Sun },
      { slug: "desavantages", plural: "Désavantages", icon: Moon },
    ],
  },
  { title: "Capacités", entries: kinds },
  { title: "Matériel", entries: [{ slug: "equipement", plural: "Équipement", icon: Backpack }] },
] as const;
export type Category = (typeof sections)[number]["entries"][number];
export const categories = sections.flatMap<Category>((section) => section.entries);
