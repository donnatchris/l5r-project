"use client";

import { Fragment, useId, useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { Wind, Mountain, Waves, Flame, CircleDot, ScrollText } from "lucide-react";
import { ringLabels } from "@/features/character-builder/components/fields";
import type { SpellOption } from "@/rules-engine/creation/character-catalog";
import { AcquisitionCard } from "./acquisition-picker";
import { filterSpells } from "./spell-order";

const elements = [
  { key: "ALL", icon: ScrollText },
  { key: "AIR", icon: Wind },
  { key: "EARTH", icon: Mountain },
  { key: "WATER", icon: Waves },
  { key: "FIRE", icon: Flame },
  { key: "VOID", icon: CircleDot },
] as const;

type SpellChoice = Pick<
  SpellOption,
  "id" | "slug" | "name" | "description" | "rings" | "masteryLevel" | "source"
>;

export function SpellChoices({
  options,
  selected,
  onChange,
  limit,
  single = false,
}: {
  options: SpellChoice[];
  selected: string[];
  onChange: (selection: string[]) => void;
  limit: number;
  single?: boolean;
}) {
  const group = useId();
  const [search, setSearch] = useState("");
  const matches = filterSpells(options, search);
  return (
    <Tabs.Root
      defaultValue="ALL"
      className="grid min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-3"
    >
      <Tabs.List aria-label="Élément du sort" className="grid grid-cols-6 border-b">
        {elements.map(({ key, icon: Icon }) => (
          <Tabs.Tab
            key={key}
            value={key}
            className="flex cursor-pointer flex-col items-center justify-center gap-1 border-b-2 border-transparent py-2 text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:ring-2 sm:flex-row sm:gap-2 sm:text-sm data-active:border-primary data-active:bg-primary/5 data-active:text-primary"
          >
            <Icon size={16} aria-hidden />
            {key === "ALL" ? "Tous" : ringLabels[key]}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <input
        type="search"
        aria-label="Rechercher par nom, élément ou maîtrise"
        placeholder="Nom du sort, élément ou maîtrise"
        className="rounded-lg border p-2"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {elements.map(({ key }) => {
        const visible =
          key === "ALL" ? matches : matches.filter((spell) => spell.rings.includes(key));
        return (
          <Tabs.Panel
            key={key}
            value={key}
            className="hidden:hidden -m-1 grid content-start gap-3 overflow-y-auto p-1"
          >
            {!visible.length && (
              <p>
                {search.trim()
                  ? "Aucun résultat dans cet onglet."
                  : "Aucun sort disponible pour cet élément."}
              </p>
            )}
            {visible.map((spell, index) => {
              const checked = selected.includes(spell.slug);
              return (
                <Fragment key={spell.id}>
                  {visible[index - 1]?.masteryLevel !== spell.masteryLevel && (
                    <h3 className="flex items-center gap-3 font-serif text-lg font-semibold text-primary after:h-px after:flex-1 after:bg-border">
                      Maîtrise {spell.masteryLevel}
                    </h3>
                  )}
                  <AcquisitionCard
                    option={spell}
                    details={
                      <strong>
                        {[
                          ...spell.rings.map((r) => ringLabels[r]),
                          "Maîtrise " + spell.masteryLevel,
                        ].join(" · ")}
                      </strong>
                    }
                  >
                    <input
                      type={single ? "radio" : "checkbox"}
                      name={single ? group : undefined}
                      className="size-4 shrink-0 accent-primary"
                      checked={checked}
                      disabled={!single && !checked && selected.length >= limit}
                      onChange={() =>
                        onChange(
                          single
                            ? [spell.slug]
                            : checked
                              ? selected.filter((s) => s !== spell.slug)
                              : [...selected, spell.slug],
                        )
                      }
                    />
                  </AcquisitionCard>
                </Fragment>
              );
            })}
          </Tabs.Panel>
        );
      })}
    </Tabs.Root>
  );
}
