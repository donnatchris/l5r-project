"use client";

import { useState, type ReactNode } from "react";
import { Tabs } from "@base-ui/react/tabs";
import {
  Backpack,
  Shield,
  Shirt,
  PawPrint,
  Package,
  ArrowUpRight,
  GraduationCap,
  Swords,
  Store,
  VenetianMask,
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
  ChevronDown,
  Layers,
  CircleHelp,
} from "lucide-react";
import { SourceNote, ringLabels } from "@/features/character-builder/components/fields";
import type { Technique } from "@/generated/prisma/client";
import type { Source } from "@/rules-engine/creation/character-catalog";
import { cn } from "@/lib/utils";
import { skillCategories } from "../skill-categories";
import { rankHeading } from "../character-sheet/acquisition-order";

import {
  catalogRanks,
  type CatalogFilter,
  catalogDetails,
  filterCatalog,
  subtypes,
  type Searchable,
} from "./catalog-order";

const all = { key: "ALL", icon: ScrollText, label: "Tous" } as const;
const elements = [
  { key: "AIR", icon: Wind },
  { key: "EARTH", icon: Mountain },
  { key: "WATER", icon: Waves },
  { key: "FIRE", icon: Flame },
  { key: "VOID", icon: CircleDot },
] as const;

const equipmentTypes = [
  { key: "WEAPON", icon: Swords, label: "Armes" },
  { key: "ARMOR", icon: Shield, label: "Armures" },
  { key: "AMMUNITION", icon: ArrowUpRight, label: "Munitions" },
  { key: "CLOTHING", icon: Shirt, label: "Vêtements" },
  { key: "MOUNT", icon: PawPrint, label: "Montures" },
  { key: "PACK", icon: Backpack, label: "Paquetage" },
  { key: "MISCELLANEOUS", icon: Package, label: "Objets divers" },
] as const;

const skillTypes = [
  { key: "HIGH", icon: GraduationCap },
  { key: "BUGEI", icon: Swords },
  { key: "MERCHANT", icon: Store },
  { key: "LOW", icon: VenetianMask },
] as const;

const traitTypes = [
  { key: "PHYSICAL", icon: BicepsFlexed },
  { key: "MENTAL", icon: Brain },
  { key: "SOCIAL", icon: Users },
  { key: "MATERIAL", icon: Coins },
  { key: "SPIRITUAL", icon: Flower2 },
  { key: "VARIES", icon: Shuffle },
] as const;

type TabKey = "ALL" | CatalogFilter;

type SchoolTechnique = Pick<Technique, "id" | "rank" | "name" | "description" | "sourcePage"> & {
  sourcebook: { name: string } | null;
};

type CatalogEntry = Searchable & {
  id: string;
  description?: string | null;
  source?: Source;
  schoolTechniques?: SchoolTechnique[];
};

type ClanSchool = CatalogEntry & {
  historical: boolean;
  context: string | null;
  contextSource?: Source;
};

export type Option = CatalogEntry & { clanSchools?: ClanSchool[] };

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
  const ranks = control || showElements ? [] : catalogRanks(options);
  const skills = skillTypes.filter(({ key }) => options.some((o) => o.category === key));
  const equipment = equipmentTypes.filter(({ key }) => options.some((o) => o.category === key));
  const tabs = equipment.length
    ? equipment
    : showElements
      ? elements.map((item) => ({ ...item, label: ringLabels[item.key] }))
      : skills.length
        ? skills.map((item) => ({ ...item, label: skillCategories[item.key] }))
        : ranks.length
          ? ranks.map((rank) => ({
              key: rank ?? ("UNRANKED" as const),
              label: rank == null ? "Non précisé" : `Rang ${rank}`,
              icon: rank == null ? CircleHelp : Layers,
            }))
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
              ? "Aucune entrée pour ce filtre."
              : "Aucune entrée disponible."}
        </p>
      )}
      {visible.map((option, index) => (
        <AcquisitionCard
          key={option.id}
          option={option}
          heading={
            ranks.length && active !== "ALL" ? null : rankHeading(option, visible[index - 1])
          }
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
  const filters = [skills.length ? { ...all, label: "Toutes" } : all, ...tabs];
  return (
    <Tabs.Root
      value={active}
      onValueChange={setSelected}
      className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3"
    >
      <div data-catalog-filters={control ? undefined : ""} className={filtersClass}>
        <Tabs.List
          aria-label={
            showElements ? "Élément" : skills.length ? "Catégorie" : ranks.length ? "Rang" : "Type"
          }
          className={cn("border-b", showElements ? "grid grid-cols-6" : "flex flex-wrap")}
        >
          {filters.map(({ key, icon: Icon, label }) => (
            <Tabs.Tab
              key={key}
              value={key}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-1 border-b-2 border-transparent py-2 text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:ring-2 sm:text-sm data-active:border-primary data-active:bg-primary/5 data-active:text-primary",
                showElements ? "sm:flex-row sm:gap-2" : "grow basis-20 px-1 lg:flex-row",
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
        <EntryDetails option={option} reason={reason} />
        {option.clanSchools && option.clanSchools.length > 0 && (
          <ClanSchools schools={option.clanSchools} />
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

function SchoolTechniques({ techniques }: { techniques: SchoolTechnique[] }) {
  return (
    <section className="grid gap-2">
      <h3 className="font-serif text-lg font-semibold">Techniques</h3>
      <div className="divide-y rounded-lg border">
        {techniques.map(({ id, rank, name, description, sourcebook, sourcePage }) => (
          <details key={id} className="group">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md px-3 py-2.5 hover:bg-primary/5 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              <span className="shrink-0 text-sm font-medium text-primary">
                {rank == null ? "Rang non précisé" : `Rang ${rank}`}
              </span>
              <span className="font-medium">{name}</span>
              <ChevronDown aria-hidden className="ml-auto size-4 shrink-0 group-open:rotate-180" />
            </summary>
            <div className="grid gap-2 px-3 pb-3">
              <p className="leading-relaxed whitespace-pre-line">{description}</p>
              {sourcebook && sourcePage != null ? (
                <SourceNote source={{ sourcebook: sourcebook.name, page: sourcePage }} />
              ) : (
                sourcebook && <small className="text-muted-foreground">{sourcebook.name}</small>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function EntryDetails({ option, reason }: { option: CatalogEntry; reason?: string }) {
  const facts = Object.entries(option.facts ?? {}).filter(([, value]) => value);
  return (
    <>
      {" "}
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
      {option.schoolTechniques && option.schoolTechniques.length > 0 && (
        <SchoolTechniques techniques={option.schoolTechniques} />
      )}
    </>
  );
}

function ClanSchools({ schools }: { schools: ClanSchool[] }) {
  return (
    <section className="grid gap-2">
      <h3 className="font-serif text-lg font-semibold">Écoles</h3>
      <div className="divide-y rounded-lg border">
        {schools.map((school) => (
          <details key={school.id} className="group/school">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md px-3 py-2.5 hover:bg-primary/5 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              <span className="grid">
                <span className="font-medium">{school.name}</span>
                <span className="text-sm text-muted-foreground">
                  {school.subtitle}
                  {school.historical && " · Accès historique"}
                </span>
              </span>
              <ChevronDown
                aria-hidden
                className="ml-auto size-4 shrink-0 group-open/school:rotate-180"
              />
            </summary>
            <div className="grid gap-2 px-3 pb-3">
              {school.context && (
                <div className="rounded-md bg-muted p-3 text-sm">
                  <p>{school.context}</p>
                  {school.contextSource && <SourceNote source={school.contextSource} />}
                </div>
              )}
              <EntryDetails option={school} />
              {school.source && <SourceNote source={school.source} />}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
