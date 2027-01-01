import { BookOpen, Compass, ScrollText, Swords } from "lucide-react";

const features = [
  {
    icon: Compass,
    title: "Créez vos personnages",
    description:
      "Choisissez un clan, une famille et une école. Définissez ensuite ce qui distingue votre samouraï, de ses compétences de prédilection à ses faiblesses.",
    quote:
      "Un habile sabreur peut vaincre un ennemi. Un habile maître peut en vaincre des milliers.",
    author: "Doji Hoturi",
    source: "The Book of Air, p. 20",
  },
  {
    icon: ScrollText,
    title: "Faites évoluer vos samouraïs",
    description:
      "Au retour d’une mission, notez l’expérience gagnée. Comparez les coûts avant de dépenser vos points pour améliorer un trait ou acquérir une compétence.",
    quote: "Après une victoire, resserrez la jugulaire de votre casque.",
    author: "Mirumoto Hojatsu",
    source: "The Book of Void, p. 32",
  },
  {
    icon: Swords,
    title: "Jouez avec la feuille dynamique",
    description:
      "À la cour, retrouvez les dés à lancer pour convaincre un rival. En duel, notez votre initiative et suivez vos blessures directement sur la feuille.",
    quote:
      "La valeur d'un samouraï se mesure à la qualité de sa mort. Viens, que je donne de la valeur à ta vie.",
    author: "Hida Daizu",
  },
  {
    icon: BookOpen,
    title: "Consultez le catalogue",
    description:
      "Retrouvez les effets d’un sort, les maîtrises d’une compétence ou les techniques enseignées à chaque rang d’une école.",
    quote:
      "Le duelliste apprend à connaître les limites de son esprit et de son corps pour les dépasser le temps d’un instant parfait.",
    author: "Kakita Toshimoko",
    source: "The Book of Air, p. 16",
  },
];

export function Features() {
  return (
    <section
      aria-label="Fonctionnalités"
      className="border-t border-primary/30 bg-card px-6 py-10 md:py-16"
    >
      <ul className="mx-auto grid max-w-7xl gap-y-10 md:grid-cols-2 md:gap-x-10 xl:grid-cols-4 xl:gap-x-0">
        {features.map(({ icon: Icon, title, description, quote, author, source }) => (
          <li
            key={title}
            className="grid gap-5 md:row-span-3 md:grid-rows-subgrid xl:border-l xl:border-primary/20 xl:px-7 xl:first:border-0"
          >
            <h2 className="flex items-start gap-3 font-serif text-2xl leading-tight text-balance">
              <Icon
                aria-hidden="true"
                className="mt-1 size-6 shrink-0 text-primary"
                strokeWidth={1.5}
              />
              {title}
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">{description}</p>
            <figure className="flex flex-col justify-between gap-4 border-t border-primary/20 pt-5">
              <blockquote className="font-serif text-lg leading-snug text-pretty italic">
                « {quote} »
              </blockquote>
              <figcaption className="text-sm text-primary md:min-h-10">
                {author}
                {source && (
                  <cite className="mt-1 block text-xs text-muted-foreground">{source}</cite>
                )}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
