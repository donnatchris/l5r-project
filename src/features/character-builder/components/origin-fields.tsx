"use client";

import { useFormContext } from "react-hook-form";

import { Input } from "@/components/ui/input";
import type { OriginCatalog } from "@/rules-engine/creation/character-catalog";
import { getTrainingKey } from "@/rules-engine/creation/character-rules";
import type { CharacterDraft } from "@/rules-engine/creation/character-schema";
import {
  eligibleFamilies,
  eligibleSchools,
  evaluateOrigin,
  isTrueRonin,
} from "@/rules-engine/creation/origin-rules";
import { Section, Select, SourceNote } from "./fields";

const clanKinds = new Set(["MAJOR_CLAN", "MINOR_CLAN", "UNCLASSIFIED_CLAN"]);

export function OriginFields({
  catalog,
  draft,
}: {
  catalog: OriginCatalog;
  draft: CharacterDraft;
}) {
  const { getValues, register, setValue } = useFormContext<CharacterDraft>();
  const ronin = isTrueRonin(draft.path);
  const affiliations = catalog.affiliations.filter(({ slug, kind }) =>
    ronin
      ? slug === "ronin"
      : slug !== "ronin" && (draft.path !== "CLAN_RONIN" || clanKinds.has(kind)),
  );
  const families = eligibleFamilies(catalog, draft);
  const schools = eligibleSchools(catalog, draft);
  const origin = evaluateOrigin(catalog, draft);
  const historicalLink = origin.school?.links.find(
    ({ affiliationId }) => affiliationId === draft.affiliationId,
  );
  const familyUnavailable =
    draft.familyProfileId && !families.some(({ id }) => id === draft.familyProfileId);
  const schoolUnavailable = draft.schoolId && !schools.some(({ id }) => id === draft.schoolId);

  function changeOrigin(update: () => void) {
    const previousTraining = getTrainingKey(getValues());
    update();
    setValue("agreement", "", { shouldDirty: true });
    const training = getTrainingKey(getValues());
    if (previousTraining !== training) {
      setValue("trainingKey", training, { shouldDirty: true });
      setValue("schoolSkills", {}, { shouldDirty: true });
      setValue("equipment", {}, { shouldDirty: true });
      setValue("affinity", "", { shouldDirty: true });
    }
  }

  return (
    <Section title="Origine et formation">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Parcours"
          value={draft.path}
          onChange={(event) => {
            const path = event.target.value as CharacterDraft["path"];
            changeOrigin(() => {
              setValue("path", path, { shouldDirty: true });
              if (isTrueRonin(path) !== ronin) {
                setValue(
                  "affiliationId",
                  isTrueRonin(path)
                    ? (catalog.affiliations.find(({ slug }) => slug === "ronin")?.id ?? "")
                    : "",
                  { shouldDirty: true },
                );
                setValue("familyProfileId", "", { shouldDirty: true });
                setValue("schoolId", "", { shouldDirty: true });
                setValue("schoolException", "", { shouldDirty: true });
              }
              if (path === "RONIN_WITHOUT_SCHOOL") setValue("schoolId", "", { shouldDirty: true });
            });
          }}
        >
          <option value="STANDARD">Personnage affilié</option>
          <option value="CLAN_RONIN">Rônin de clan</option>
          <option value="RONIN_WITHOUT_SCHOOL">Véritable rônin sans école</option>
          <option value="RONIN_PATH">Véritable rônin avec une voie de rang 1</option>
        </Select>
        <Select
          label={ronin ? "Affiliation" : "Clan ou affiliation"}
          value={draft.affiliationId}
          onChange={(event) =>
            changeOrigin(() => setValue("affiliationId", event.target.value, { shouldDirty: true }))
          }
        >
          <option value="">Choisir une affiliation</option>
          {draft.affiliationId && !affiliations.some(({ id }) => id === draft.affiliationId) && (
            <option value={draft.affiliationId} disabled>
              Affiliation devenue incompatible
            </option>
          )}
          {affiliations.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
        <label className="grid content-start gap-1.5 text-sm font-medium">
          Année de campagne <span className="sr-only">(facultative)</span>
          <Input
            inputMode="numeric"
            maxLength={4}
            value={draft.settingYear}
            onChange={(event) =>
              changeOrigin(() =>
                setValue("settingYear", event.target.value.replace(/\D/g, ""), {
                  shouldDirty: true,
                }),
              )
            }
          />
        </label>
        {!ronin && (
          <Select
            label="Famille"
            disabled={!draft.affiliationId}
            value={draft.familyProfileId}
            onChange={(event) =>
              changeOrigin(() =>
                setValue("familyProfileId", event.target.value, { shouldDirty: true }),
              )
            }
          >
            <option value="">Choisir une famille</option>
            {familyUnavailable && (
              <option value={draft.familyProfileId} disabled>
                Famille devenue incompatible
              </option>
            )}
            {families.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        )}
        {!ronin && (
          <Select
            label="Accès à l’école"
            disabled={!origin.family}
            value={draft.schoolException}
            onChange={(event) =>
              changeOrigin(() =>
                setValue(
                  "schoolException",
                  event.target.value as CharacterDraft["schoolException"],
                  { shouldDirty: true },
                ),
              )
            }
          >
            <option value="">École de l’affiliation</option>
            {catalog.differentSchool && (
              <option value="DIFFERENT_SCHOOL">Autre clan avec l’avantage École différente</option>
            )}
            <option value="HISTORICAL">Rattachement historique documenté</option>
          </Select>
        )}
        {draft.path !== "RONIN_WITHOUT_SCHOOL" && (
          <Select
            label={ronin ? "Voie de rônin" : "École initiale"}
            disabled={!draft.affiliationId || (!ronin && !origin.family)}
            value={draft.schoolId}
            onChange={(event) =>
              changeOrigin(() => setValue("schoolId", event.target.value, { shouldDirty: true }))
            }
          >
            <option value="">Choisir une formation</option>
            {schoolUnavailable && (
              <option value={draft.schoolId} disabled>
                Formation devenue incompatible
              </option>
            )}
            {schools.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </div>
      {(familyUnavailable || schoolUnavailable) && (
        <p className="text-sm text-destructive">
          Corrigez la famille ou la formation devenue incompatible.
        </p>
      )}
      {origin.family && <SourceNote source={origin.family.source} />}
      {origin.school && <SourceNote source={origin.school.source} />}
      {draft.schoolException === "DIFFERENT_SCHOOL" && catalog.differentSchool && (
        <p className="text-sm">
          L’avantage École différente sera ajouté au budget.{" "}
          <SourceNote source={catalog.differentSchool.source} />
        </p>
      )}
      {origin.agreementKey && (
        <label className="grid gap-1.5 text-sm">
          <span className="flex items-start gap-2">
            <input
              type="checkbox"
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
      <input type="hidden" {...register("agreement")} />
    </Section>
  );
}
