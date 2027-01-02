"use client";

import { ChevronDown, CircleHelp } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cinzel } from "@/app/fonts";
import { SheetHelp } from "./sheet-help";
import styles from "./character-sheet.module.css";

type SheetSectionProps = {
  empty?: boolean;
  sources?: boolean;
  id?: string;
  title: string;
  topic?: ComponentProps<typeof SheetHelp>["topic"];
  className?: string;
  children: ReactNode;
};

export function SheetSection({
  id,
  title,
  topic,
  empty = false,
  sources = false,
  className = "",
  children,
}: SheetSectionProps) {
  const generatedId = useId();
  const headingId = id ?? generatedId;
  const [expanded, setExpanded] = useState(true);

  return (
    <section
      aria-labelledby={headingId}
      className={`${styles.ledgerSection} ${className}`}
      data-empty={empty || undefined}
      data-sources={sources || undefined}
    >
      <h2 className={`${cinzel.className} ${styles.sectionHeading}`}>
        <button
          id={headingId}
          type="button"
          className={styles.sectionToggle}
          aria-expanded={expanded}
          aria-controls={`${headingId}-content`}
          onClick={() => setExpanded(!expanded)}
        >
          {title}
          <ChevronDown size={20} aria-hidden="true" />
        </button>
        {topic && (
          <SheetHelp topic={topic}>
            <CircleHelp size={18} aria-hidden="true" />
            <span className="sr-only">Aide · {title}</span>
          </SheetHelp>
        )}
      </h2>
      <div
        id={`${headingId}-content`}
        className={styles.sectionBody}
        data-collapsed={!expanded || undefined}
      >
        {children}
      </div>
    </section>
  );
}
