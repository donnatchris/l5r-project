import { Compass, ScrollText, Swords } from "lucide-react";

const features = [
  {
    icon: Compass,
    title: "Création guidée",
    description:
      "Choisissez votre clan, votre famille et votre école. Explorez les techniques enseignées par vos maîtres, puis donnez vie à votre samouraï en définissant ses ambitions et ses faiblesses.",
    quote:
      "Un habile sabreur peut vaincre un ennemi. Un habile maître peut en vaincre des milliers.",
    author: "Doji Hoturi",
    source: "The Book of Air, p. 20",
  },
  {
    icon: ScrollText,
    title: "Fiche de personnage",
    description:
      "À la cour comme en duel, gardez vos anneaux, vos traits et vos compétences sous les yeux. Avant un jet de dés, consultez le détail de vos techniques et les bonus qui s’appliquent.",
    quote:
      "Le duelliste apprend à connaître les limites de son esprit et de son corps pour les dépasser le temps d’un instant parfait.",
    author: "Kakita Toshimoko",
    source: "The Book of Air, p. 16",
  },
  {
    icon: Swords,
    title: "Progression",
    description:
      "Au retour d’une mission, notez l’expérience gagnée. Comparez le coût d’une nouvelle compétence à celui d’un trait amélioré et gardez une trace de vos choix au fil des séances.",
    quote: "Après une victoire, resserrez la jugulaire de votre casque.",
    author: "Mirumoto Hojatsu",
    source: "The Book of Void, p. 32",
  },
];

export function Features() {
  return (
    <section
      aria-label="Le créateur de personnages"
      className="border-t border-primary/30 bg-card px-6 py-10 md:py-16"
    >
      <ul className="mx-auto grid max-w-6xl divide-y divide-primary/20 md:grid-cols-3 md:divide-x md:divide-y-0">
        {features.map(({ icon: Icon, title, description, quote, author, source }) => (
          <li
            key={title}
            className="grid gap-5 py-8 first:pt-0 last:pb-0 md:row-span-3 md:grid-rows-subgrid md:px-6 md:py-0 lg:px-9"
          >
            <h2 className="flex items-center gap-3 font-serif text-2xl">
              <Icon aria-hidden="true" className="size-6 shrink-0 text-primary" strokeWidth={1.5} />
              {title}
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">{description}</p>
            <figure className="flex flex-col justify-between gap-4 border-t border-primary/20 pt-5">
              <blockquote className="font-serif text-lg leading-snug text-pretty italic">
                « {quote} »
              </blockquote>
              <figcaption className="text-sm text-primary">
                {author}
                <cite className="mt-1 block text-xs text-muted-foreground">{source}</cite>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
