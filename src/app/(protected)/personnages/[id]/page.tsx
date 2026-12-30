import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { readCharacter } from "@/features/character-builder/character-service";
import styles from "@/features/character-sheet/character-sheet.module.css";
import { CharacterSheet } from "@/features/character-sheet/character-sheet";
import { sheetDraftBase, sheetSkillOptions } from "@/features/character-sheet/sheet-service";
import { auth } from "@/lib/auth";

export default function SheetPage({ params }: PageProps<"/personnages/[id]">) {
  return (
    <Suspense
      fallback={
        <p role="status" className={`${styles.page} ${styles.loading}`}>
          Chargement de la fiche…
        </p>
      }
    >
      <SheetContent params={params} />
    </Suspense>
  );
}

async function SheetContent({ params }: Pick<PageProps<"/personnages/[id]">, "params">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const { id } = await params;
  const character = await readCharacter(session.user.id, id);
  if (!character) notFound();

  const { honor, glory, status, draftTraining, rankPricingTraits, updatedAt, ...display } =
    character;
  const catalog = draftTraining ? await sheetSkillOptions() : [];
  const base = sheetDraftBase(
    {
      name: display.name,
      honor,
      glory,
      status,
      draftTraining,
      rankPricingTraits,
      remainingXp: display.remainingXp,
      spentXp: display.spentXp,
    },
    catalog,
  );
  return (
    <CharacterSheet
      key={id}
      id={id}
      character={display}
      base={base}
      revision={updatedAt.toISOString()}
    />
  );
}
