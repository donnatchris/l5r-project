import type { ComponentProps, ReactNode } from "react";

import type { Source } from "@/rules-engine/creation/character-catalog";

export const attributeLabels = {
  AGILITY: "Agilité",
  AWARENESS: "Intuition",
  INTELLIGENCE: "Intelligence",
  PERCEPTION: "Perception",
  REFLEXES: "Réflexes",
  STAMINA: "Constitution",
  STRENGTH: "Force",
  WILLPOWER: "Volonté",
  VOID: "Vide",
} as const;

export const ringLabels = {
  AIR: "Air",
  EARTH: "Terre",
  FIRE: "Feu",
  WATER: "Eau",
  VOID: "Vide",
} as const;

export function SourceNote({ source }: { source: Source }) {
  return (
    <small className="text-muted-foreground">
      {source.sourcebook}, p. {source.page}
      {source.endPage ? `–${source.endPage}` : ""}
    </small>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:p-6">
      <h2 className="font-serif text-2xl tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

export function Select({
  label,
  children,
  ...props
}: ComponentProps<"select"> & { label: string }) {
  return (
    <label className="grid min-w-0 content-start gap-1.5 text-sm font-medium">
      {label}
      <select
        {...props}
        aria-label={label}
        className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
      >
        {children}
      </select>
    </label>
  );
}
