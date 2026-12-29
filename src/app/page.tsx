import { ArrowRight } from "lucide-react";
import { Cinzel } from "next/font/google";
import Image from "next/image";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import styles from "./page.module.css";

const title = Cinzel({ subsets: ["latin"], weight: "600" });

export default function Home() {
  const accountButton = cn(
    buttonVariants({ variant: "link", size: "lg" }),
    "h-11 px-2 text-foreground decoration-primary underline-offset-6 hover:text-primary",
  );

  return (
    <main className="relative isolate flex min-h-svh flex-1 items-center overflow-hidden bg-background py-12">
      <Image
        src="/katana.webp"
        alt=""
        fill
        sizes="100vw"
        loading="eager"
        fetchPriority="high"
        className="-z-10 object-cover object-[78%_center] md:object-[80%_center]"
      />
      <div className="ml-[4%] flex w-[72%] flex-col items-center text-center md:ml-[6%] md:w-[52%]">
        <Image
          src="/cinq-anneaux.png"
          alt=""
          width={240}
          height={227}
          unoptimized
          className={cn(styles.rings, "mb-7 w-[clamp(5rem,9vw,9rem)]")}
        />
        <h1 className={cn(title.className, "leading-none uppercase drop-shadow-lg")}>
          <span className="block text-[clamp(1rem,4.4vw,2.4rem)] tracking-[0.12em] md:text-[min(2.4vw,3rem)]">
            La Légende des
          </span>
          <span className="mt-2 block text-[8.1vw] tracking-[-0.04em] text-primary md:text-[min(5.8vw,7.25rem)]">
            Cinq Anneaux
          </span>
        </h1>
        <p className="mt-5 flex items-center gap-3 text-xs font-medium tracking-[0.25em] uppercase before:h-px before:w-8 before:bg-primary/60 after:h-px after:w-8 after:bg-primary/60">
          4e édition
        </p>
        <p className="mt-10 text-base text-foreground sm:text-lg">Créateur de personnages</p>
        <div className="mt-5 flex w-full max-w-[21rem] flex-col gap-2">
          <Link
            href="/personnages"
            className={cn(
              buttonVariants({ variant: "secondary", size: "lg" }),
              "h-13 gap-4 border-primary/60 text-[0.95rem] hover:bg-secondary/85",
            )}
          >
            Accéder à l’application
            <ArrowRight aria-hidden="true" />
          </Link>
          <div className="flex flex-wrap items-center justify-evenly">
            <Link href="/login" className={accountButton}>
              Se connecter
            </Link>
            <Link href="/signin" className={accountButton}>
              Créer un compte
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
