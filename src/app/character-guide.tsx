import { Dices, Pencil, Settings, Printer } from "lucide-react";
import Link from "next/link";
import { tabs } from "@/features/character-sheet/tabs";
import { cinzel } from "./fonts";

const uses: Record<(typeof tabs)[number][0], string> = {
  characteristics: "Améliorez un trait ou une compétence et vérifiez le coût en XP.",
  abilities: "Choisissez vos avantages et désavantages. Retrouvez vos techniques d’école.",
  combat: "Réglez votre initiative, consultez votre défense et suivez vos blessures.",
  spells: "Choisissez vos sorts de départ et consultez leur description.",
  tattoos: "Complétez les choix de tatouages ou de kihos proposés par votre formation.",
  equipment: "Gérez vos armes, votre armure et le contenu de votre sac.",
  background: "Notez les noms des alliés, vos promesses et les pistes à suivre.",
};

const heading = "mb-4 font-serif text-2xl font-semibold text-primary";

export function CharacterGuide() {
  return (
    <section
      id="comment-ca-marche"
      aria-labelledby="guide-title"
      className="mx-auto w-[92%] max-w-6xl scroll-mt-20 border-t border-primary/30 py-10 leading-relaxed"
    >
      <h2 id="guide-title" className={`${cinzel.className} mb-8 text-3xl sm:text-4xl`}>
        Comment ça marche ?
      </h2>
      <div className="grid gap-10 lg:grid-cols-[4fr_5fr]">
        <section>
          <h3 className={heading}>Créer un personnage</h3>
          <ol className="list-decimal space-y-4 pl-6 marker:font-bold marker:text-primary">
            <li>
              <strong>Campagne.</strong> Sélectionnez votre campagne ou « Sans campagne ». Vérifiez
              avec le MJ les livres autorisés, les XP de départ et l’héroïsme (points de vie par
              niveau).
            </li>
            <li>
              <strong>Clan et famille.</strong> Choisissez votre origine, puis votre famille ou
              votre ordre. Une famille manque ? Vérifiez l’année de campagne.
            </li>
            <li>
              <strong>École et nom.</strong> Choisissez votre formation, complétez les options
              proposées et nommez votre personnage.
            </li>
            <li>
              <strong>Créer le personnage</strong> ouvre la fiche en mode édition. Terminez les
              choix de départ, puis dépensez vos points d’expérience en surveillant « XP restants ».
            </li>
          </ol>
          <p className="my-5 border-l-2 border-primary bg-primary/10 px-4 py-3">
            Avant de partir, cliquez sur <strong>Enregistrer les modifications</strong>. Pour
            reprendre, ouvrez votre personnage dans « Mes personnages », puis cliquez sur « Modifier
            la fiche ».
          </p>
          <Link
            className="inline-block rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
            href="/character-builder?start=1#top"
          >
            Commencer la création
          </Link>
        </section>
        <section id="fiche">
          <h3 className={heading}>Où trouver quoi sur la fiche ?</h3>
          <p className="mb-5">
            De nombreuses <strong>bulles d’info</strong> rappellent les règles directement sur la
            fiche. Survolez ou touchez le « ? » à côté du titre « Anneaux et Traits » pour voir
            comment se calcule le rang d’un Anneau.
          </p>
          <dl className="divide-y divide-primary/20">
            {tabs.map(([key, label, Icon]) => (
              <div key={key} className="py-3 first:pt-0">
                <dt className="flex items-center gap-3 font-semibold">
                  <Icon aria-hidden className="size-5 text-primary" />
                  {label}
                </dt>
                <dd className="pl-8 text-muted-foreground">{uses[key]}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section className="mt-8 border-t border-primary/30 pt-6">
        <h3 className={heading}>En haut de la fiche</h3>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 [&_svg]:mb-2 [&_svg]:text-primary">
          <p>
            <Pencil aria-hidden />
            <strong>Mode édition.</strong> Cliquez sur «Modifier la fiche» pour dépenser vos XP ou
            ajouter des notes. Choisissez «Enregistrer les modifications» pour les garder, ou
            «Quitter l’édition» pour revenir à la lecture.
          </p>
          <p>
            <Dices aria-hidden />
            <strong>Jet libre</strong> est un lanceur de dé libre, qui permet de choisir combien de
            dés lancer et combien en garder.
          </p>
          <p>
            <Settings aria-hidden />
            <strong>Configuration</strong> permet de sélectionner les sources autorisées, le niveau
            d’héroïsme ou encore autoriser l’achat de capacité de manière totalement libre, sans
            vérifier aucun prérequis.
          </p>
          <p>
            <Printer aria-hidden />
            <strong>Imprimer la fiche</strong> ouvre la fenêtre d’impression. Pour un PDF,
            choisissez cette destination si votre navigateur la propose.
          </p>
        </div>
      </section>
      <section className="mt-8 border-t border-primary/30 pt-6">
        <h3 className={heading}>Fonctionnalités à venir</h3>
        <ul className="list-disc space-y-3 pl-5 marker:text-primary">
          <li>
            <strong>Gestion des états.</strong> L'onglet <cite>Combat</cite> de la feuille de
            personnage prendra bientôt en charge les différents états et leurs conséquences.
          </li>
          <li>
            <strong>Sources supplémentaires.</strong> Le catalogue intègrera bientôt de nouvelles
            sources, comme <cite>The Book of Earth</cite> et <cite>The Book of Fire</cite>.
          </li>
          <li>
            <strong>Serveur MCP.</strong> Vous pourrez connecter votre IA habituelle à l’application
            et lui demander de créer des personnages pour vous.
          </li>
        </ul>
      </section>
    </section>
  );
}
