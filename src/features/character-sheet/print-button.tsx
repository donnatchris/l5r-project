"use client";

import { Printer } from "lucide-react";

import styles from "./character-sheet.module.css";

export function PrintButton() {
  return (
    <button
      type="button"
      className={styles.actionButton}
      title="Imprimer la fiche"
      onClick={() => window.print()}
    >
      <Printer size={16} aria-hidden="true" />
      <span className={styles.toolbarText}>Imprimer la fiche</span>
    </button>
  );
}
