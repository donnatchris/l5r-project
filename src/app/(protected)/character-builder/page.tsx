import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { listCampaigns } from "@/features/campaigns/campaign-service";
import {
  loadCreationCatalog,
  loadOriginCatalog,
} from "@/features/character-builder/catalog-service";
import { readDraft } from "@/features/character-builder/character-service";
import { CharacterForm } from "@/features/character-builder/components/character-form";
import { auth } from "@/lib/auth";
import { emptyDraft } from "@/rules-engine/creation/character-schema";

export const metadata: Metadata = { title: "Création de personnage · La Légende des Cinq Anneaux" };

export default function BuilderPage({ searchParams }: PageProps<"/character-builder">) {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">
      <Link href="/personnages" className="text-sm text-primary hover:underline">
        Mes personnages
      </Link>
      <h1 className="mt-2 mb-6 font-serif text-4xl tracking-tight sm:text-5xl">
        Créer un personnage
      </h1>
      <Suspense
        fallback={
          <p role="status" className="text-sm text-muted-foreground">
            Chargement du catalogue…
          </p>
        }
      >
        <BuilderContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function BuilderContent({
  searchParams,
}: Pick<PageProps<"/character-builder">, "searchParams">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const { draft } = await searchParams;
  if (Array.isArray(draft) || (draft && !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/.test(draft)))
    notFound();
  const [origins, stored, campaigns] = await Promise.all([
    loadOriginCatalog(),
    draft ? readDraft(session.user.id, draft) : null,
    listCampaigns(session.user.id),
  ]);
  if (draft && !stored) notFound();
  if (!origins.affiliations.length) return <p role="status">Le catalogue de création est vide.</p>;
  const initial = stored ?? { id: randomUUID(), revision: null, draft: emptyDraft };
  const initialOptions = stored ? await loadCreationCatalog(origins, initial.draft) : null;
  return (
    <CharacterForm
      key={stored?.id ?? "new"}
      origins={origins}
      campaigns={campaigns}
      initial={initial}
      initialOptions={initialOptions}
    />
  );
}
