import { CharacterGuide } from "@/app/character-guide";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { cinzel } from "@/app/fonts";
import { destinations } from "../destinations";
import styles from "./accueil.module.css";

export const metadata = { title: "Accueil · La Légende des Cinq Anneaux" };

export default function WelcomePage() {
  return (
    <main className={styles.page}>
      <header className={styles.panorama}>
        <Image
          src="/estampe-fiche.webp"
          alt=""
          fill
          sizes="100vw"
          loading="eager"
          className={styles.landscape}
        />
        <div className={styles.intro}>
          <h1 className={cinzel.className}>
            Bienvenue à <span>Rokugan</span>
          </h1>
          <p>Créez et gérez vos personnages pour la quatrième édition de L5R.</p>
        </div>
      </header>
      <nav aria-label="Rubriques de l’application" className={styles.menu}>
        {destinations.map(({ href, label, description, icon: Icon }) => (
          <Link key={href} href={href} className={styles.entry}>
            <span className={styles.seal}>
              <Icon aria-hidden size={28} strokeWidth={1.5} />
            </span>
            <div>
              <h2>{label}</h2>
              <p>{description}</p>
            </div>
            <ArrowRight aria-hidden size={20} className={styles.arrow} />
          </Link>
        ))}
      </nav>
      <CharacterGuide />
    </main>
  );
}
