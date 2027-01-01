"use client";

import { CatalogList } from "../catalog/catalog-list";
import type { SpellOption } from "@/rules-engine/creation/character-catalog";

type SpellChoice = Pick<
  SpellOption,
  "id" | "slug" | "name" | "description" | "rings" | "masteryLevel" | "source"
>;

export function SpellChoices({
  options,
  selected,
  onChange,
  limit,
}: {
  options: SpellChoice[];
  selected: string[];
  onChange: (selection: string[]) => void;
  limit: number;
}) {
  return (
    <CatalogList
      options={options}
      showElements
      control={(spell) => {
        const checked = selected.includes(spell.slug);
        return (
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-primary"
            checked={checked}
            disabled={!checked && selected.length >= limit}
            onChange={() =>
              onChange(
                checked ? selected.filter((s) => s !== spell.slug) : [...selected, spell.slug],
              )
            }
          />
        );
      }}
    />
  );
}
