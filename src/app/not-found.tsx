import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FiveRings } from "./five-rings";
import { cinzel } from "./fonts";

export const metadata: Metadata = {
  title: "Page introuvable | La Légende des Cinq Anneaux",
};

export default function NotFound() {
  return (
    <main className="relative isolate flex min-h-dvh items-center py-12">
      <Image
        src="/calligraphie.webp"
        alt=""
        fill
        sizes="100vw"
        className="-z-10 object-cover object-[78%_center] opacity-60 md:object-[80%_center] md:opacity-100"
      />
      <div className="flex w-full flex-col items-center px-5 text-center md:ml-[6%] md:w-[52%]">
        <h1 className={cn(cinzel.className, "uppercase drop-shadow-lg")}>
          <span className="sr-only">Erreur 404 — </span>
          <span
            aria-hidden="true"
            className="mb-6 flex items-center justify-center gap-[0.08em] text-[clamp(5rem,24vw,10rem)] leading-none text-primary md:text-[min(13vw,11rem)]"
          >
            4
            <FiveRings className="w-[0.82em]" />4
          </span>
          <span className="block text-2xl tracking-wide text-balance lg:text-4xl">
            Page introuvable
          </span>
        </h1>
        <p className="mt-4 text-pretty">Cette page a été déplacée ou n’existe pas.</p>
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: "secondary", size: "lg" }),
            "mt-8 h-13 gap-4 border-primary/60 px-8 text-[0.95rem] hover:bg-secondary/85",
          )}
        >
          <ArrowLeft aria-hidden="true" />
          Retour à l’accueil
        </Link>
      </div>
    </main>
  );
}
