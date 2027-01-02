import { ArrowRight, Brush, Stamp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";

import { buttonVariants } from "@/components/ui/button";
import { clanColor } from "@/features/character-builder/clan-color";
import { listCharacters } from "@/features/character-builder/character-service";
import { MenuLink } from "@/components/menu-link";
import { requireSession } from "@/lib/require-session";
import styles from "../landscape.module.css";
import cards from "./cards.module.css";
import { DeleteCharacterDialog } from "./delete-character-dialog";

export const metadata: Metadata = {
  title: "Mes personnages · La Légende des Cinq Anneaux",
};

export default function CharactersPage() {
  return (
    <div className={styles.landscape}>
      <main className="mx-auto w-full max-w-5xl px-4 pt-12 pb-12 sm:px-8 sm:pt-6">
        <MenuLink className="mb-3 text-shadow-black text-shadow-md" />
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Mes personnages</h1>
          <Link href="/character-builder" className={buttonVariants()}>
            Créer un personnage
          </Link>
        </header>
        <Suspense fallback={<p role="status">Chargement des personnages…</p>}>
          <CharacterList />
        </Suspense>
      </main>
    </div>
  );
}

async function CharacterList() {
  const session = await requireSession();
  const characters = await listCharacters(session.user.id).catch(() => null);
  if (!characters)
    return (
      <p role="alert" className="rounded-xl bg-card p-5 text-destructive">
        La liste des personnages est indisponible.
      </p>
    );
  if (!characters.length)
    return (
      <p className="rounded-xl border border-primary/20 bg-card p-6 text-muted-foreground">
        Vous n’avez pas encore de personnage.
      </p>
    );
  return (
    <ul className="grid gap-5 md:grid-cols-2">
      {characters.map((character) => {
        const name = character.name?.trim() || "Personnage sans nom";
        const StatusIcon = character.finalizedAt ? Stamp : Brush;
        return (
          <li
            key={character.id}
            className={cards.card}
            style={{ "--clan": clanColor(character.affiliation ?? undefined) } as CSSProperties}
          >
            <Link
              className={cards.link}
              href={
                character.finalizedAt
                  ? `/personnages/${character.id}`
                  : `/character-builder?draft=${character.id}`
              }
            >
              <span className={cards.banner} aria-hidden="true">
                <span className={cards.seal}>{Array.from(name)[0]}</span>
              </span>
              <div className="flex min-w-0 flex-col items-start px-4 py-3 wrap-anywhere">
                <div className="mb-2 w-full pr-9">
                  {character.affiliation && (
                    <p className={cards.clan}>{character.affiliation.name}</p>
                  )}
                  <h2 className="font-serif text-2xl leading-tight sm:text-3xl">{name}</h2>
                  {character.initialSchool && (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {character.initialSchool.name}
                    </p>
                  )}
                </div>
                <div className="mt-auto flex w-full items-center gap-2 border-t border-border pt-1.5 text-sm">
                  <StatusIcon aria-hidden="true" className="size-4 text-primary" />
                  {character.finalizedAt ? "Finalisé" : "Brouillon"}
                  <ArrowRight aria-hidden="true" className="ml-auto size-4 text-primary" />
                </div>
              </div>
            </Link>
            <div className="absolute top-2 right-2">
              <DeleteCharacterDialog id={character.id} name={name} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
