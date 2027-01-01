import type { ReactNode } from "react";
import styles from "./catalogue.module.css";

export default function CatalogLayout({ children }: { children: ReactNode }) {
  return <div className={styles.landscape}>{children}</div>;
}
