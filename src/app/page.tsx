import { ArrowRight } from "lucide-react";
import { Caveat } from "next/font/google";
import Image from "next/image";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Features } from "./features";
import { cinzel } from "./fonts";
import { Katana } from "./katana";
import { FiveRings } from "./five-rings";

const caveat = Caveat({ subsets: ["latin"], weight: "700" });

export default function Home() {
  const accountButton = cn(
    buttonVariants({ variant: "link", size: "lg" }),
    "h-11 px-2 text-foreground decoration-primary underline-offset-6 hover:text-primary",
  );

  return (
    <main>
      <div className="relative isolate flex min-h-dvh items-center overflow-hidden bg-background py-12">
        <Image
          src="/calligraphie.webp"
          alt=""
          fill
          sizes="100vw"
          loading="eager"
          fetchPriority="high"
          className="-z-10 object-cover object-[78%_center] md:object-[80%_center]"
        />
        <Katana />
        <div className="ml-[4%] flex w-[72%] flex-col items-center text-center md:ml-[6%] md:w-[52%]">
          <FiveRings className="mb-7 w-[clamp(5rem,9vw,9rem)]" />
          <h1 className={cn(cinzel.className, "leading-none uppercase drop-shadow-lg")}>
            <span className="block text-[clamp(1rem,4.4vw,2.4rem)] tracking-[0.12em] md:text-[min(2.4vw,3rem)]">
              La Légende des
            </span>
            <span className="relative mt-2 block text-[8.1vw] tracking-[-0.04em] text-primary md:text-[min(5.8vw,7.25rem)]">
              Cinq Anneaux{" "}
              <span
                className={cn(
                  caveat.className,
                  "absolute top-[46%] -right-[4%] -rotate-12 text-[0.64em] tracking-normal text-[#C52D38] normal-case drop-shadow-[0_2px_2px_#191818]",
                )}
              >
                beyond
              </span>
            </span>
          </h1>
          <p className="mt-5 flex items-center gap-3 text-xs font-medium tracking-[0.25em] uppercase before:h-px before:w-8 before:bg-primary/60 after:h-px after:w-8 after:bg-primary/60">
            4e édition
          </p>
          <p className="mt-10 text-base text-foreground sm:text-lg">
            Créez et jouez vos personnages pour la quatrième édition
          </p>
          <div className="mt-5 flex w-full max-w-[21rem] flex-col gap-2">
            <Link
              href="/accueil"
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
      </div>
      <Features />
    </main>
  );
}
