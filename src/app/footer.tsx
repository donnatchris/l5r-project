import { ArrowUpRight, Mail } from "lucide-react";
import Link from "next/link";
import { z } from "zod";

import { FiveRings } from "./five-rings";
import { cinzel } from "./fonts";

export function Footer() {
  const name = z.string().trim().min(1).catch("").parse(process.env.FOOTER_NAME);
  const email = z.email().catch("").parse(process.env.FOOTER_EMAIL);
  const website = z.hostname().catch("").parse(process.env.FOOTER_WEBSITE);

  return (
    <footer className="relative z-0 mt-auto bg-transparent text-sm text-muted-foreground print:hidden">
      <div className="h-px bg-linear-to-r from-transparent via-primary/45 to-transparent" />
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-5 pt-6 pb-4 sm:flex-row sm:justify-between sm:px-8 [&_a]:outline-offset-4 [&_a]:transition-colors [&_a:focus-visible]:outline-primary">
        <Link
          href="/"
          className={`${cinzel.className} flex items-center gap-3 tracking-widest text-primary hover:text-foreground`}
        >
          <FiveRings className="h-auto w-10" />
          Accueil
        </Link>
        <div className="text-center sm:text-right">
          {name && (
            <p>
              Développé par <span className="font-medium text-foreground">{name}</span>
            </p>
          )}
          {(email || website) && (
            <div className="mt-1 flex flex-wrap justify-center gap-x-5 text-xs sm:justify-end">
              {email && (
                <a
                  className="flex items-center gap-1.5 py-1 hover:text-primary"
                  href={`mailto:${email}`}
                >
                  <Mail aria-hidden className="size-3.5 text-primary" />
                  {email}
                </a>
              )}
              {website && (
                <a
                  className="flex items-center gap-1 py-1 hover:text-primary"
                  href={`https://${website}`}
                >
                  {website}
                  <ArrowUpRight aria-hidden className="size-3.5 text-primary" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-5 text-center text-xs leading-relaxed text-balance sm:px-8">
        Projet non officiel créé par un fan pour un usage personnel et à des fins de démonstration.
        Sans affiliation avec les éditeurs de La Légende des Cinq Anneaux.
      </p>
    </footer>
  );
}
