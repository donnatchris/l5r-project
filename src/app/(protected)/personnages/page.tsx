import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { listCharacters } from "@/features/character-builder/character-service";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Mes personnages · La Légende des Cinq Anneaux",
};

export default function CharactersPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Mes personnages</h1>
        <Link href="/character-builder" className={buttonVariants()}>
          Créer un personnage
        </Link>
      </header>
      <Link href="/campagnes" className="mb-5 inline-block text-sm text-primary hover:underline">
        Paramètres de campagne
      </Link>
      <Suspense fallback={<p role="status">Chargement des personnages…</p>}>
        <CharacterList />
      </Suspense>
    </main>
  );
}

async function CharacterList() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const characters = await listCharacters(session.user.id).catch(() => null);
  if (!characters)
    return (
      <p role="alert" className="text-destructive">
        La liste des personnages est indisponible.
      </p>
    );
  if (!characters.length)
    return <p className="text-muted-foreground">Vous n’avez pas encore de personnage.</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {characters.map((character) => (
        <li key={character.id} className="grid gap-2 rounded-lg border border-border bg-card p-4">
          <Link
            className="font-serif text-2xl hover:underline"
            href={
              character.finalizedAt
                ? `/personnages/${character.id}`
                : `/character-builder?draft=${character.id}`
            }
          >
            {character.name || "Personnage sans nom"}
          </Link>
          <p className="text-sm text-muted-foreground">
            {[character.affiliation?.name, character.initialSchool?.name]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="text-sm">{character.finalizedAt ? "Finalisé" : "Brouillon"}</p>
        </li>
      ))}
    </ul>
  );
}
