import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Mes personnages · La Légende des Cinq Anneaux",
};

export default function CharactersPage() {
  return (
    <main className="grid flex-1 place-items-center px-4 py-12">
      <Suspense fallback={<p role="status">Ouverture de votre espace…</p>}>
        <CharacterSpace />
      </Suspense>
    </main>
  );
}

async function CharacterSpace() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  return (
    <section className="w-full max-w-lg space-y-4 border bg-card p-8 sm:p-10">
      <h1 className="font-serif text-4xl tracking-tight">Mes personnages</h1>
      <p className="text-muted-foreground">
        La création et la gestion des personnages seront disponibles ici.
      </p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        Retour à l’accueil
      </Link>
    </section>
  );
}
