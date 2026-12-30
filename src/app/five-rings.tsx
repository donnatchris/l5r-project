import Image from "next/image";

import { cn } from "@/lib/utils";
import styles from "./page.module.css";

export function FiveRings({ className }: { className: string }) {
  return (
    <Image
      src="/cinq-anneaux.png"
      alt=""
      width={240}
      height={227}
      unoptimized
      className={cn(styles.rings, className)}
    />
  );
}
