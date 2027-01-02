import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { loadTraitCatalog } from "@/features/character-builder/catalog-service";
import { readCharacter } from "@/features/character-builder/character-service";
import {
  SchoolTrainingForm,
  TraitAcquisitionForm,
} from "@/features/character-progression/trait-form";
import {
  pendingSchoolTransition,
  schoolOptions,
} from "@/features/character-progression/school-service";
import { incompatibleSchoolTypes } from "@/rules-engine/progression/school-transition";
import { MenuLink } from "@/components/menu-link";
import { requireSession } from "@/lib/require-session";
import { prisma } from "@/lib/prisma";
import { hasTraitPriceOptions } from "@/rules-engine/creation/catalog-rules";

type Props = PageProps<"/personnages/[id]/progression">;

export default function ProgressionPage({ params }: Props) {
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-8">
      <Suspense fallback={<p role="status">Chargement de la progression…</p>}>
        <ProgressionContent params={params} />
      </Suspense>
    </main>
  );
}

async function ProgressionContent({ params }: Pick<Props, "params">) {
  const session = await requireSession();
  const { id } = await params;
  const character = await readCharacter(session.user.id, id);
  if (!character) notFound();

  const [traits, affiliations, skills, schools, training, pending] = await Promise.all([
    loadTraitCatalog(prisma, character.allowedSourcebookIds),
    prisma.affiliation.findMany({
      where: { playable: true },
      orderBy: { name: "asc" },
      select: { slug: true, name: true },
    }),
    prisma.skill.findMany({
      where: { supersededById: null, sourcebookId: { in: character.allowedSourcebookIds } },
      orderBy: { name: "asc" },
      select: { id: true, slug: true, name: true, group: true, category: true },
    }),
    prisma.school.findMany({
      where: {
        playable: true,
        category: "BASIC",
        sourcebookId: { in: character.allowedSourcebookIds },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, types: true },
    }),
    schoolOptions(session.user.id, id),
    pendingSchoolTransition(prisma, id),
  ]);
  const history = training?.history ?? [];
  const targets = history.length
    ? schools.filter(
        (school) =>
          !history.some(({ id }) => id === school.id) &&
          !incompatibleSchoolTypes(
            history.flatMap(({ types }) => types),
            school.types,
          ),
      )
    : [];

  const obtuse = traits.find(({ slug }) => slug === "obtuse");
  const isObtuse = character.traits.some(({ id }) => id === obtuse?.id);
  const trainingSkills = skills.flatMap(({ id, slug, name, category }) => {
    const currentRank = character.summary?.skills.find((skill) => skill.name === name)?.rank ?? 0;
    if (currentRank >= 10) return [];
    const nextRank = currentRank + 1;
    const cost =
      nextRank *
      (isObtuse && category === "HIGH" && !["investigation", "medicine"].includes(slug) ? 2 : 1);
    return [{ id, name, nextRank, cost }];
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MenuLink />
        <Link href={`/personnages/${id}`} className="text-sm text-primary hover:underline">
          Revenir à la fiche
        </Link>
      </div>
      <h1 className="font-serif text-4xl">{character.name || "Personnage sans nom"}</h1>
      {pending && (
        <SchoolTrainingForm
          id={id}
          name={pending.targetSchool.name}
          nextInsightRank={pending.nextInsightRank}
          skills={trainingSkills}
        />
      )}
      <TraitAcquisitionForm
        id={id}
        traits={traits.filter(
          ({ slug, pricing }) =>
            slug !== "different-school" &&
            (slug !== "multiple-schools" || (!pending && targets.length > 0)) &&
            hasTraitPriceOptions(pricing, character.traitPriceContext),
        )}
        priceContext={character.traitPriceContext}
        schools={targets.map(({ id, name }) => ({ id, name }))}
        schoolSkillSlugs={training?.current?.skillGrants.map(({ skill }) => skill.slug) ?? []}
        betrothed={character.betrothed}
        skills={skills}
        affiliations={affiliations}
        availableXp={character.remainingXp}
      />
    </>
  );
}
