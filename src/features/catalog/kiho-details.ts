import { ringLabels } from "@/features/character-builder/components/fields";
import type { KihoOption } from "@/rules-engine/kihos";
const types = {
  INTERNAL: "Interne",
  KHARMIC: "Karmique",
  MYSTICAL: "Mystique",
  MARTIAL: "Martial",
};

export function kihoDetails(k: Pick<KihoOption, "ring" | "masteryLevel" | "type" | "atemi">) {
  return [ringLabels[k.ring], "Maîtrise " + k.masteryLevel, kihoType(k)]
    .filter(Boolean)
    .join(" · ");
}

export function kihoType(k: Pick<KihoOption, "type" | "atemi">) {
  return types[k.type] + (k.atemi ? " · Atemi" : "");
}
