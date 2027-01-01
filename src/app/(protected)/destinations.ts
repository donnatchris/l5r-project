import { BookOpen, CircleUserRound, UserRoundPlus, Users } from "lucide-react";

export const destinations = [
  {
    href: "/personnages",
    label: "Mes personnages",
    icon: Users,
    description: "Retrouvez vos fiches, reprenez un brouillon ou faites progresser vos samouraïs.",
  },
  {
    href: "/character-builder",
    label: "Créer un personnage",
    icon: UserRoundPlus,
    description:
      "Choisissez un clan, une famille et une école, puis répartissez vos points d’expérience.",
  },
  {
    href: "/catalogue",
    label: "Catalogue",
    icon: BookOpen,
    description: "Explorez les écoles de Rokugan, leurs techniques et les sorts des shugenja.",
  },
  {
    href: "/mon-compte",
    label: "Mon compte",
    icon: CircleUserRound,
    description: "Consultez votre profil et vérifiez le statut de votre adresse e-mail.",
  },
] as const;
