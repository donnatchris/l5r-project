import { defaultWoundMultiplier, woundMultipliers } from "@/rules-engine/wounds";

export function WoundOptions({ inherit }: { inherit?: number }) {
  return (
    <>
      {inherit !== undefined && <option value="">Campagne (×{inherit})</option>}
      {woundMultipliers.map((value) => (
        <option key={value} value={value}>
          Terre × {value}
          {value === defaultWoundMultiplier ? " (standard)" : ""}
        </option>
      ))}
    </>
  );
}
