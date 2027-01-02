import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { clanColor } from "@/features/character-builder/clan-color";
import { listCharacters } from "@/features/character-builder/character-service";
import { MenuLink } from "@/components/menu-link";
import { requireSession } from "@/lib/require-session";
import styles from "../landscape.module.css";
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
        <Link
          href="/campagnes"
          className="mb-5 inline-block rounded-lg border border-primary/30 bg-card px-4 py-2 text-sm text-primary hover:underline"
        >
          Paramètres de campagne
        </Link>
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
    <ul className="grid gap-3 sm:grid-cols-2">
      {characters.map((character) => {
        const name = character.name?.trim() || "Personnage sans nom";
        const color = character.affiliation ? clanColor(character.affiliation) : undefined;
        return (
          <li
            key={character.id}
            className="grid gap-2 rounded-lg border border-border bg-zinc-700 p-4 text-white"
            style={{
              borderColor: color,
              backgroundColor: color ? `oklch(from ${color} min(l, 0.52) c h)` : undefined,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <Link
                className="min-w-0 font-serif text-2xl wrap-anywhere hover:underline focus-visible:outline-white"
                href={
                  character.finalizedAt
                    ? `/personnages/${character.id}`
                    : `/character-builder?draft=${character.id}`
                }
              >
                {name}
              </Link>
              <DeleteCharacterDialog id={character.id} name={name} />
            </div>
            <p className="text-sm">
              {[character.affiliation?.name, character.initialSchool?.name]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="text-sm">{character.finalizedAt ? "Finalisé" : "Brouillon"}</p>
          </li>
        );
      })}
    </ul>
  );
}
