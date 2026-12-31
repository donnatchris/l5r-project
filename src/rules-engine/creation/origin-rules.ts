import type { OriginCatalog } from "./character-catalog";
import type { OriginChoices } from "./character-schema";

const coreRonin = "ronin";
const clanKinds = new Set(["MAJOR_CLAN", "MINOR_CLAN", "UNCLASSIFIED_CLAN"]);

function withinPeriod(year: number | null, from: number | null, until: number | null) {
  if (from === null && until === null) return true;
  return year !== null && (from === null || year >= from) && (until === null || year <= until);
}

export function eligibleFamilies(catalog: OriginCatalog, origin: OriginChoices) {
  const year = origin.settingYear ? Number(origin.settingYear) : null;
  return catalog.families.filter(
    (family) =>
      family.affiliationId === origin.affiliationId &&
      withinPeriod(year, family.from, family.until) &&
      !family.review,
  );
}

export function isTrueRonin(path: OriginChoices["path"]) {
  return path === "RONIN_WITHOUT_SCHOOL" || path === "RONIN_PATH";
}

export function eligibleSchools(catalog: OriginCatalog, origin: OriginChoices) {
  const affiliation = catalog.affiliations.find(({ id }) => id === origin.affiliationId);
  if (!affiliation || origin.path === "RONIN_WITHOUT_SCHOOL") return [];
  const isClan = clanKinds.has(affiliation.kind);
  const year = origin.settingYear ? Number(origin.settingYear) : null;
  if (origin.path === "RONIN_PATH") {
    return affiliation.slug === coreRonin && !origin.familyProfileId && !origin.schoolException
      ? catalog.schools.filter(({ roninEntry }) => roninEntry)
      : [];
  }
  if (
    affiliation.slug === coreRonin ||
    !eligibleFamilies(catalog, origin).some(({ id }) => id === origin.familyProfileId)
  )
    return [];

  return catalog.schools.filter((school) => {
    if (school.category !== "BASIC") return false;
    const link = school.links.find(({ affiliationId }) => affiliationId === affiliation.id);
    if (origin.schoolException === "DIFFERENT_SCHOOL") {
      return (
        !!catalog.differentSchool &&
        isClan &&
        !link &&
        school.links.some(
          (target) =>
            target.kind === "LISTED" &&
            withinPeriod(year, target.from, target.until) &&
            catalog.affiliations.some(
              ({ id, kind }) => id === target.affiliationId && clanKinds.has(kind),
            ),
        )
      );
    }
    if (!link || !withinPeriod(year, link.from, link.until)) return false;
    if (origin.schoolException === "HISTORICAL") {
      return (
        link.kind === "HISTORICAL_REUSE" &&
        !!link.source &&
        (!link.familyIds.length || link.familyIds.includes(origin.familyProfileId))
      );
    }
    return (
      link.kind === "LISTED" &&
      (isClan || !link.familyIds.length || link.familyIds.includes(origin.familyProfileId))
    );
  });
}

export function evaluateOrigin(catalog: OriginCatalog, origin: OriginChoices) {
  const affiliation = catalog.affiliations.find(({ id }) => id === origin.affiliationId);
  const family = eligibleFamilies(catalog, origin).find(({ id }) => id === origin.familyProfileId);
  const school = eligibleSchools(catalog, origin).find(({ id }) => id === origin.schoolId);
  const issues: string[] = [];
  if (!affiliation) issues.push("Choisissez une affiliation.");
  else if (isTrueRonin(origin.path) !== (affiliation.slug === coreRonin)) {
    issues.push("Cette affiliation ne correspond pas au parcours choisi.");
  }
  if (origin.path === "CLAN_RONIN" && affiliation && !clanKinds.has(affiliation.kind))
    issues.push("Un rônin de clan doit choisir son clan d’origine.");
  if (isTrueRonin(origin.path)) {
    if (origin.familyProfileId || origin.schoolException)
      issues.push("Cette origine rônin ne comporte ni famille ni dérogation d’école.");
  } else if (!family) issues.push("Choisissez un profil familial accessible.");
  if (origin.path === "RONIN_WITHOUT_SCHOOL") {
    if (origin.schoolId) issues.push("Ce parcours ne comporte pas d’école.");
  } else if (!school) issues.push("Choisissez une école ou une voie accessible.");

  const agreementKey =
    school && origin.schoolException === "HISTORICAL"
      ? JSON.stringify([
          origin.affiliationId,
          origin.familyProfileId,
          school.id,
          origin.settingYear,
          origin.schoolException,
        ])
      : "";
  return { affiliation, family, school, issues, agreementKey };
}
