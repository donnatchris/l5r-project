"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import styles from "./character-sheet.module.css";

import { tabs } from "./tabs";

type SheetTabsProps = Record<(typeof tabs)[number][0] | "stats", ReactNode>;

export function SheetTabs({ stats, ...panels }: SheetTabsProps) {
  return (
    <Tabs.Root defaultValue="characteristics">
      <Tabs.List className={styles.tabList} aria-label="Rubriques du personnage">
        {tabs.map(([value, label, Icon]) => (
          <Tabs.Tab
            key={value}
            value={value}
            className={styles.tab}
            aria-label={label}
            title={label}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {stats}
      {/* Keep drafts mounted and let print CSS display even the inactive panels. */}
      {tabs.map(([value]) => (
        <Tabs.Panel key={value} value={value} keepMounted hidden={false} className={styles.folio}>
          {panels[value]}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
