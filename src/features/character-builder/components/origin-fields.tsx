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
      .filter(({ slug, kind }) =>
        ronin
          ? slug === "ronin"
          : slug !== "ronin" && (draft.path !== "CLAN_RONIN" || clanKinds.has(kind)),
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
            { id: "STANDARD", name: "Personnage affilié" },
            { id: "CLAN_RONIN", name: "Rônin de clan" },
            { id: "RONIN_WITHOUT_SCHOOL", name: "Rônin sans école" },
            { id: "RONIN_PATH", name: "Rônin avec voie de rang 1" },
          ]}
        />
        <ChoiceCards
          label="Clan ou affiliation"
          options={affiliations.map((clan) => ({ ...clan, color: clanColor(clan) }))}
          value={draft.affiliationId}
          onChange={(affiliationId) => changeOrigin({ affiliationId })}
        />
      </>
    );
  }
  if (step === 2)
    return ronin ? (
      <p>Ce parcours de rônin ne comporte pas de famille.</p>
    ) : (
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
      {draft.path === "RONIN_WITHOUT_SCHOOL" ? (
        <p>Ce parcours de rônin ne comporte pas d’école.</p>
      ) : (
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
