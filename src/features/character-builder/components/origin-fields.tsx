"use client";

import { useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import type { OriginCatalog } from "@/rules-engine/creation/character-catalog";
import { getTrainingKey } from "@/rules-engine/creation/character-rules";
import type { CharacterDraft, OriginChoices } from "@/rules-engine/creation/character-schema";
import {
  eligibleFamilies,
  eligibleSchools,
  evaluateOrigin,
  isTrueRonin,
} from "@/rules-engine/creation/origin-rules";
import { clanColor } from "../clan-color";
import { ChoiceCards } from "./choice-cards";
import { SourceNote } from "./fields";

const clanKinds = new Set(["MAJOR_CLAN", "MINOR_CLAN", "UNCLASSIFIED_CLAN"]);

export function OriginFields({
  catalog,
  draft,
  step,
}: {
  catalog: OriginCatalog;
  draft: CharacterDraft;
  step: number;
}) {
  const { setValue } = useFormContext<CharacterDraft>();
  const ronin = isTrueRonin(draft.path);
  const origin = evaluateOrigin(catalog, draft);
  const historicalLink = origin.school?.links.find(
    ({ affiliationId }) => affiliationId === draft.affiliationId,
  );

  function changeOrigin(update: Partial<OriginChoices>) {
    const next = { ...draft, ...update };
    if (update.path) {
      if (isTrueRonin(next.path)) {
        next.affiliationId = catalog.affiliations.find(({ slug }) => slug === "ronin")?.id ?? "";
        next.schoolException = "";
      } else if (
        ronin ||
        (next.path === "CLAN_RONIN" && !clanKinds.has(origin.affiliation?.kind ?? ""))
      ) {
        next.affiliationId = "";
      }
    }
    if (next.affiliationId !== draft.affiliationId) next.schoolException = "";
    if (!eligibleFamilies(catalog, next).some(({ id }) => id === next.familyProfileId))
      next.familyProfileId = "";
    if (!eligibleSchools(catalog, next).some(({ id }) => id === next.schoolId)) next.schoolId = "";
    for (const key of [
      "path",
      "affiliationId",
      "settingYear",
      "familyProfileId",
      "schoolException",
      "schoolId",
    ] as const) {
      if (next[key] !== draft[key]) setValue(key, next[key], { shouldDirty: true });
    }
    setValue("agreement", "", { shouldDirty: true });
    const training = getTrainingKey(next);
    if (getTrainingKey(draft) !== training) {
      setValue("trainingKey", training, { shouldDirty: true });
      setValue("tattoos", [], { shouldDirty: true });
      setValue("kihos", [], { shouldDirty: true });
      setValue("schoolSkills", {}, { shouldDirty: true });
      setValue("equipment", {}, { shouldDirty: true });
      setValue("affinity", "", { shouldDirty: true });
    }
  }

  if (step === 1) {
    const affiliations = catalog.affiliations
      .filter(
        ({ slug, kind }) =>
          slug !== "ronin" && (draft.path !== "CLAN_RONIN" || clanKinds.has(kind)),
      )
      .sort((a, b) => Number(b.kind === "MAJOR_CLAN") - Number(a.kind === "MAJOR_CLAN"));
    return (
      <>
        <ChoiceCards<CharacterDraft["path"]>
          compact
          label="Parcours"
          value={draft.path}
          onChange={(path) => changeOrigin({ path })}
          options={[
            {
              id: "STANDARD",
              name: "Personnage affilié",
              description:
                "Vous servez un clan, la lignée impériale ou la Confrérie de Shinsei.\nVotre affiliation détermine les familles ou les ordres et les écoles accessibles.",
            },
            {
              id: "CLAN_RONIN",
              name: "Rônin de clan",
              description:
                "Votre clan vous a banni. Vous ne pouvez plus porter le nom de votre famille.\nVous gardez le bonus familial et votre formation, mais ne progressez plus dans votre école.",
            },
            {
              id: "RONIN_WITHOUT_SCHOOL",
              name: "Option 1 · Rônin sans école",
              description:
                "Vous avez grandi sans clan et appris à vous débrouiller sans maître.\nVous débutez sans bonus familial ni technique d’école, avec 25 XP supplémentaires et 3,5 en Honneur.",
            },
            {
              id: "RONIN_PATH",
              name: "Option 2 · Rônin avec voie de rang 1",
              description:
                "Vous avez grandi sans clan, mais un groupe de rônin vous a enseigné sa technique.\nVous débutez sans bonus familial, avec une voie de rang 1 et 10 XP supplémentaires.",
            },
          ]}
        />
        <p className="text-sm">
          Les trois parcours de rônin incluent automatiquement le Désavantage social. Pour apprendre
          de nouvelles techniques en gagnant des rangs de Réputation, vous devrez trouver des voies
          de rônin de rang supérieur.
        </p>
        {ronin ? (
          origin.affiliation ? (
            <p role="status">
              {draft.path === "RONIN_WITHOUT_SCHOOL"
                ? "Option 1 sélectionnée. À l’étape « École », vous choisirez votre armure. Pour apprendre une voie dès la création, sélectionnez l’option 2 ci-dessus."
                : "Option 2 sélectionnée. Vous choisirez votre voie de rang 1 à l’étape « École »."}
            </p>
          ) : (
            <p role="alert">L’affiliation des rônin manque au catalogue.</p>
          )
        ) : (
          <ChoiceCards
            label="Clan ou affiliation"
            options={affiliations.map((clan) => ({ ...clan, color: clanColor(clan) }))}
            value={draft.affiliationId}
            onChange={(affiliationId) => changeOrigin({ affiliationId })}
          />
        )}
      </>
    );
  }
  if (step === 2)
    return ronin ? null : (
      <>
        <label className="grid max-w-64 gap-1.5 text-sm">
          Année de campagne (facultative)
          <Input
            inputMode="numeric"
            maxLength={4}
            value={draft.settingYear}
            onChange={(event) =>
              changeOrigin({ settingYear: event.target.value.replace(/\D/g, "") })
            }
          />
        </label>
        <ChoiceCards
          label="Famille"
          options={eligibleFamilies(catalog, draft)}
          value={draft.familyProfileId}
          onChange={(familyProfileId) => changeOrigin({ familyProfileId })}
        />
      </>
    );

  return (
    <>
      {!ronin && (
        <ChoiceCards<CharacterDraft["schoolException"]>
          compact
          label="Accès à l’école"
          value={draft.schoolException}
          onChange={(schoolException) => changeOrigin({ schoolException })}
          options={[
            { id: "", name: "École de l’affiliation" },
            ...(catalog.differentSchool
              ? [{ id: "DIFFERENT_SCHOOL" as const, name: "Avantage École différente" }]
              : []),
            { id: "HISTORICAL", name: "Rattachement historique" },
          ]}
        />
      )}
      {draft.schoolException === "DIFFERENT_SCHOOL" && catalog.differentSchool && (
        <p className="text-sm">
          L’avantage École différente sera ajouté au budget.{" "}
          <SourceNote source={catalog.differentSchool.source} />
        </p>
      )}
      {draft.path !== "RONIN_WITHOUT_SCHOOL" && (
        <ChoiceCards
          label={ronin ? "Voie de rônin" : "École initiale"}
          options={eligibleSchools(catalog, draft).map((school) => ({
            ...school,
            color: clanColor(
              catalog.affiliations.find((clan) =>
                school.links.some(
                  (link) => link.kind === "LISTED" && link.affiliationId === clan.id,
                ),
              ),
            ),
          }))}
          value={draft.schoolId}
          onChange={(schoolId) => changeOrigin({ schoolId })}
        />
      )}
      {origin.agreementKey && (
        <label className="grid gap-1.5 text-sm">
          <span className="flex items-start gap-2">
            <input
              type="checkbox"
              required
              className="mt-1 accent-primary"
              checked={draft.agreement === origin.agreementKey}
              onChange={(event) =>
                setValue("agreement", event.target.checked ? origin.agreementKey : "", {
                  shouldDirty: true,
                })
              }
            />
            Je confirme que le MJ autorise cette école pour cette origine et cette période.
          </span>
          {historicalLink?.source && <SourceNote source={historicalLink.source} />}
        </label>
      )}
    </>
  );
}
