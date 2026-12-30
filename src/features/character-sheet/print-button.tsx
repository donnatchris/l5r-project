"use client";

import { Printer } from "lucide-react";

import styles from "./character-sheet.module.css";

export function PrintButton() {
  return (
    <button type="button" className={styles.actionButton} onClick={() => window.print()}>
      <Printer size={16} aria-hidden="true" />
      Imprimer la fiche
    </button>
  );
}
