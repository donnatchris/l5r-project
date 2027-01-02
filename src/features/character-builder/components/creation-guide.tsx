import { ArrowRight, Pencil, Printer, Save } from "lucide-react";
import Link from "next/link";

import styles from "./character-builder.module.css";

const steps = [
  [
    "Campagne",
    "Validez avec le MJ les seuils de blessure, les XP de départ, les options et les livres autorisés.",
  ],
  [
    "Clan",
    "Choisissez un clan, les Familles Impériales, la Confrérie de Shinsei ou un parcours de rônin.",
  ],
  ["Famille", "Selon votre origine, choisissez votre famille ou votre ordre monastique."],
  ["École", "Choisissez votre formation et les options de départ qui vous sont proposées."],
  ["Nom", "Nommez votre personnage et complétez vos choix de départ."],
];

export function CreationGuide() {
  return (
    <div className={styles.form}>
      <div className="grid lg:grid-cols-2">
        <section className="p-(--gutter)">
          <h2 className="font-serif text-2xl">Les cinq étapes du formulaire</h2>
          <ol className="mt-6 grid gap-5">
            {steps.map(([title, description], index) => (
              <li key={title} className="grid grid-cols-[auto_1fr] gap-x-4">
                <span aria-hidden className={`${styles.stepNumber} text-(--gold)`}>
                  {index + 1}
                </span>
                <strong>{title}</strong>
                <p className="text-(--muted)">{description}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="grid content-start gap-5 bg-(--panel) p-(--gutter) [&_strong]:text-(--paper)">
          <h2 className="font-serif text-2xl text-(--gold)">La création continue sur la fiche</h2>
          <p>
            « Créer le personnage » ouvre votre fiche en <strong>mode édition</strong>. Dépensez vos
            points d’expérience (XP) pour améliorer vos traits ou vos compétences. Le compteur « XP
            restants » vous indique ce que vous pouvez encore dépenser.
          </p>
          <p>
            Complétez les choix de départ liés à votre formation, par exemple vos sorts, vos kiho ou
            vos tatouages.
          </p>
          <ul className="grid gap-4 border-t border-(--line) pt-5 text-(--muted) [&_li]:flex [&_li]:gap-3 [&_svg]:mt-1 [&_svg]:shrink-0 [&_svg]:text-(--gold)">
            <li>
              <Save size={18} aria-hidden />
              <p>
                Avant de quitter la fiche, cliquez sur{" "}
                <strong>Enregistrer les modifications</strong> pour conserver vos choix.
              </p>
            </li>
            <li>
              <Pencil size={18} aria-hidden />
              <p>
                Pour reprendre plus tard, ouvrez la fiche dans « Mes personnages » et cliquez sur{" "}
                <strong>Modifier la fiche</strong>.
              </p>
            </li>
            <li>
              <Printer size={18} aria-hidden />
              <p>
                <strong>Imprimer la fiche</strong> ouvre la fenêtre d’impression du navigateur.
              </p>
            </li>
          </ul>
        </section>
      </div>
      <div className="flex border-t border-(--line) p-4">
        <Link
          href="/character-builder?start=1#top"
          className={`${styles.submit} inline-flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--gold)`}
        >
          Commencer la création
          <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
