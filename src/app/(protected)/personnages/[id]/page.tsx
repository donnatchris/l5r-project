import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import {
  loadKihoCatalog,
  loadKataCatalog,
  loadSpellCatalog,
} from "@/features/character-builder/catalog-service";
import { remainingStartingSpellChoices } from "@/rules-engine/creation/character-rules";
import { readCharacter } from "@/features/character-builder/character-service";
import styles from "@/features/character-sheet/character-sheet.module.css";
import { CharacterSheet } from "@/features/character-sheet/character-sheet";
import { sheetDraftBase, sheetSkillOptions } from "@/features/character-sheet/sheet-service";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default function SheetPage({ params, searchParams }: PageProps<"/personnages/[id]">) {
  return (
    <Suspense
      fallback={
        <p role="status" className={`${styles.page} ${styles.loading}`}>
          Chargement de la fiche…
        </p>
      }
    >
      <SheetContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SheetContent({ params, searchParams }: PageProps<"/personnages/[id]">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const { id } = await params;
  const character = await readCharacter(session.user.id, id);
  if (!character) notFound();

  const {
    honor,
    glory,
    status,
    draftTraining,
    rankPricingTraits,
    questionAnswers,
    notes,
    updatedAt,
    ...display
  } = character;
  const starting = display.startingSpells;
  const [catalog, spellCatalog, kataCatalog, kihoCatalog, questions, query] = await Promise.all([
    draftTraining ? sheetSkillOptions() : [],
    display.rankSpellTraining ||
    (starting && remainingStartingSpellChoices(starting.school.spellRules, starting.choices))
      ? loadSpellCatalog()
      : [],
    display.kataTraining ? loadKataCatalog() : [],
    display.kihoTraining.steps.some(({ school }) => school.kihoRules || display.allowOptionalKihos)
      ? loadKihoCatalog()
      : [],
    prisma.characterQuestion.findMany({
      select: { position: true, title: true, description: true },
      orderBy: { position: "asc" },
    }),
    searchParams,
  ]);
  const base = sheetDraftBase(
    {
      name: display.name,
      notes,
      questionAnswers,
      honor,
      glory,
      status,
      draftTraining,
      rankPricingTraits,
      tattooTraining: display.tattooTraining,
      kihoTraining: display.kihoTraining,
      kataTraining: display.kataTraining,
      rankSpellTraining: display.rankSpellTraining,
      techniqueTraining: display.techniqueTraining,
      remainingXp: display.remainingXp,
      spentXp: display.spentXp,
    },
    catalog,
    kataCatalog,
    spellCatalog,
    kihoCatalog,
  );
  return (
    <CharacterSheet
      key={id}
      id={id}
      character={display}
      base={base}
      afterCreation={query.creation === "1"}
      spellCatalog={spellCatalog}
      questions={questions}
      revision={updatedAt.toISOString()}
    />
  );
}
