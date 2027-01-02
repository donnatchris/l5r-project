import { coreSourcebookId } from "@/rules-engine/sourcebooks";
import { listSourcebooks } from "@/lib/sourcebooks";
import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  loadTrainingOptions,
  loadOriginCatalog,
} from "@/features/character-builder/catalog-service";
import { listCampaigns } from "@/features/campaigns/campaign-service";
import { readDraft } from "@/features/character-builder/character-service";
import { CreationGuide } from "@/features/character-builder/components/creation-guide";
import { CharacterForm } from "@/features/character-builder/components/character-form";
import styles from "@/features/character-builder/components/character-builder.module.css";
import { MenuLink } from "@/components/menu-link";
import { requireSession } from "@/lib/require-session";
import { emptyDraft } from "@/rules-engine/creation/character-schema";
import { cinzel } from "@/app/fonts";

export const metadata: Metadata = { title: "Création de personnage · La Légende des Cinq Anneaux" };

export default function BuilderPage({ searchParams }: PageProps<"/character-builder">) {
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <MenuLink className="mb-[0.15rem] text-[#752c28]" />
        <h1 className={cinzel.className}>Créer un personnage</h1>
      </header>
      <Suspense
        fallback={
          <p role="status" className={styles.notice}>
            Chargement…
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
  const session = await requireSession();
  const { draft, start } = await searchParams;
  if (Array.isArray(draft) || (draft && !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/.test(draft)))
    notFound();
  if (!draft && start !== "1") return <CreationGuide />;

  const [sourcebooks, stored, campaigns] = await Promise.all([
    listSourcebooks(),
    draft ? readDraft(session.user.id, draft) : null,
    listCampaigns(session.user.id),
  ]);
  if (draft && !stored) notFound();
  const ids = stored?.draft.allowedSourcebookIds ?? [coreSourcebookId];
  const origins = await loadOriginCatalog(ids);
  if (!origins.affiliations.length)
    return (
      <p role="status" className={styles.notice}>
        Le catalogue de création est vide.
      </p>
    );
  const initial = stored ?? { id: randomUUID(), revision: null, draft: emptyDraft };
  const initialOptions = stored ? await loadTrainingOptions(origins, initial.draft, ids) : null;
  return (
    <CharacterForm
      key={stored?.id ?? "new"}
      campaigns={campaigns}
      sourcebooks={sourcebooks}
      origins={origins}
      initial={initial}
      initialOptions={initialOptions}
    />
  );
}
