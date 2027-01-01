"use client";

import { useState, type ReactNode } from "react";
import { Tabs } from "@base-ui/react/tabs";
import {
  Wind,
  Mountain,
  Waves,
  Flame,
  CircleDot,
  ScrollText,
  BicepsFlexed,
  Brain,
  Users,
  Coins,
  Flower2,
  Shuffle,
} from "lucide-react";
import { SourceNote, ringLabels } from "@/features/character-builder/components/fields";
import type { Source } from "@/rules-engine/creation/character-catalog";
import { cn } from "@/lib/utils";
import { rankHeading } from "../character-sheet/acquisition-order";

import { catalogDetails, filterCatalog, subtypes, type Searchable } from "./catalog-order";

const all = { key: "ALL", icon: ScrollText, label: "Tous" } as const;
const elements = [
  { key: "AIR", icon: Wind },
  { key: "EARTH", icon: Mountain },
  { key: "WATER", icon: Waves },
  { key: "FIRE", icon: Flame },
  { key: "VOID", icon: CircleDot },
] as const;

const traitTypes = [
  { key: "PHYSICAL", icon: BicepsFlexed },
  { key: "MENTAL", icon: Brain },
  { key: "SOCIAL", icon: Users },
  { key: "MATERIAL", icon: Coins },
  { key: "SPIRITUAL", icon: Flower2 },
  { key: "VARIES", icon: Shuffle },
] as const;

type TabKey = "ALL" | (typeof elements)[number]["key"] | (typeof traitTypes)[number]["key"];

export type Option = Searchable & { id: string; description?: string | null; source?: Source };

export function CatalogList<T extends Option>({
  options,
  details,
  unavailable,
  control,
  actions,
  showElements = options.some((o) => o.ring || o.rings),
}: {
  options: T[];
  details?: (option: T) => ReactNode;
  unavailable?: (option: T) => string | undefined;
  actions?: (option: T) => ReactNode;
  control?: (option: T) => ReactNode;
  showElements?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<TabKey>("ALL");
  const tabs = showElements
    ? elements.map((item) => ({ ...item, label: ringLabels[item.key] }))
    : traitTypes
        .filter(({ key }) => options.some((option) => option.subtype === key))
        .map((item) => ({ ...item, label: subtypes[item.key] }));
  const active = tabs.some(({ key }) => key === selected) ? selected : "ALL";
  const visible = filterCatalog(options, search, active === "ALL" ? undefined : active);
  const input = (
    <input
      type="search"
      aria-label="Rechercher dans le catalogue"
      placeholder="Rechercher par nom ou caractéristique…"
      className="w-full min-w-0 rounded-lg border border-input bg-background p-2 focus-visible:outline-ring"
      value={search}
      onChange={(event) => setSearch(event.target.value)}
    />
  );
  const list = (
    <>
      {!control && (
        <p role="status" className="text-sm text-muted-foreground">
          {visible.length} résultat{visible.length > 1 ? "s" : ""}
        </p>
      )}
      {!visible.length && (
        <p role="status">
          {search.trim()
            ? "Aucun résultat pour cette recherche."
            : active !== "ALL"
              ? "Aucune entrée pour cet élément."
              : "Aucune entrée disponible."}
        </p>
      )}
      {visible.map((option, index) => (
        <AcquisitionCard
          key={option.id}
          option={option}
          heading={rankHeading(option, visible[index - 1])}
          details={details?.(option)}
          actions={actions?.(option)}
          reason={unavailable?.(option)}
        >
          {control?.(option)}
        </AcquisitionCard>
      ))}
    </>
  );
  const filtersClass = cn("grid gap-3", !control && "sticky top-[69px] z-10 bg-background py-2");
  const listClass = cn("grid content-start gap-3", control && "-m-1 overflow-y-auto p-1");
  if (!tabs.length)
    return (
      <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
        <div data-catalog-filters={control ? undefined : ""} className={filtersClass}>
          {input}
        </div>
        <div className={listClass}>{list}</div>
      </div>
    );
  const filters = [all, ...tabs];
  return (
    <Tabs.Root
      value={active}
      onValueChange={setSelected}
      className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3"
    >
      <div data-catalog-filters={control ? undefined : ""} className={filtersClass}>
        <Tabs.List
          aria-label={showElements ? "Élément" : "Type"}
          className={cn("border-b", showElements ? "grid grid-cols-6" : "flex flex-wrap")}
        >
          {filters.map(({ key, icon: Icon, label }) => (
            <Tabs.Tab
              key={key}
              value={key}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-1 border-b-2 border-transparent py-2 text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:ring-2 sm:text-sm data-active:border-primary data-active:bg-primary/5 data-active:text-primary",
                showElements ? "sm:flex-row sm:gap-2" : "grow basis-20 lg:flex-row",
              )}
            >
              <Icon size={16} aria-hidden />
              {label}
            </Tabs.Tab>
          ))}
        </Tabs.List>

        {input}
      </div>
      {filters.map(({ key }) => (
        <Tabs.Panel key={key} value={key} className={cn("hidden:hidden", listClass)}>
          {active === key && list}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}

function AcquisitionCard({
  heading,
  option,
  details,
  actions,
  reason,
  children,
}: {
  heading?: string | null;
  option: Option;
  details: ReactNode;
  actions?: ReactNode;
  reason?: string;
  children?: ReactNode;
}) {
  const summary = details == null ? catalogDetails(option) : "";
  const facts = Object.entries(option.facts ?? {}).filter(([, value]) => value);
  const Container = children ? "label" : "article";
  return (
    <>
      {heading && (
        <h3 className="flex items-center gap-3 font-serif text-lg font-semibold text-primary after:h-px after:flex-1 after:bg-border">
          {heading}
        </h3>
      )}
      <Container
        className={cn(
          "grid min-w-0 gap-2 rounded-lg border p-4 wrap-anywhere",
          children
            ? "cursor-pointer hover:border-primary has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2 has-disabled:cursor-not-allowed has-disabled:border-border"
            : "bg-card sm:p-6",
        )}
      >
        <span className="flex items-center gap-3 font-serif text-xl">
          {children}
          {option.name}
        </span>
        {details ?? (summary && <strong>{summary}</strong>)}
        {facts.length > 0 && (
          <dl className="flex flex-wrap gap-x-8 gap-y-2 border-y py-3">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {reason && <span className="font-medium text-destructive">{reason}</span>}
        {option.description && (
          <span className="leading-relaxed whitespace-pre-line">{option.description}</span>
        )}
        {actions ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            {option.source && <SourceNote source={option.source} />}
            {actions}
          </div>
        ) : (
          option.source && <SourceNote source={option.source} />
        )}
      </Container>
    </>
  );
}
