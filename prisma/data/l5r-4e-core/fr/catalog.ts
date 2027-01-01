import { parseCoreCatalog } from "../catalog";
import affiliations from "./affiliations.json";
import characterTraits from "./character-traits.json";
import families from "./families.json";
import familyProfiles from "./family-profiles.json";
import kataSchools from "./kata-schools.json";
import kihos from "./kihos.json";
import tattoos from "./tattoos.json";
import katas from "./katas.json";
import schoolAffiliations from "./school-affiliations.json";
import schoolFamilyProfiles from "./school-family-profiles.json";
import schools from "./schools.json";
import sourcebooks from "./sourcebooks.json";
import spells from "./spells.json";
import techniques from "./techniques.json";

export const frenchCoreCatalog = parseCoreCatalog({
  affiliations,
  characterTraits,
  families,
  familyProfiles,
  kataSchools,
  katas,
  kihos,
  tattoos,
  schoolAffiliations,
  schoolFamilyProfiles,
  schools,
  sourcebooks,
  spells,
  techniques,
});
