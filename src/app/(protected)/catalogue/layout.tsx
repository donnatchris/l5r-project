import type { ReactNode } from "react";
import background from "../landscape.module.css";
import styles from "./catalogue.module.css";

export default function CatalogLayout({ children }: { children: ReactNode }) {
  return <div className={`${background.landscape} ${styles.landscape}`}>{children}</div>;
}
