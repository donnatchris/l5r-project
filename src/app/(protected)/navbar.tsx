"use client";

import { BookOpen, CircleUserRound, LogOut, Menu, Users } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SheetLink, useSheetNavigation } from "@/features/character-sheet/sheet-navigation";
import { authClient } from "@/lib/auth-client";
import { FiveRings } from "../five-rings";

const actionClassName =
  "size-11 rounded-full border-primary/25 bg-card/45 text-primary shadow-sm transition-colors hover:border-primary/55 hover:bg-primary/15 hover:text-primary aria-expanded:border-primary/55 aria-expanded:bg-primary/15 aria-expanded:text-primary dark:hover:bg-primary/15 motion-reduce:transition-none";

export function Navbar() {
  const navigation = useSheetNavigation();
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");

  async function signOut() {
    setStatus("pending");
    try {
      const { error } = await authClient.signOut();
      if (error) {
        setStatus("error");
        return;
      }
      window.location.replace("/");
    } catch {
      setStatus("error");
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-primary/20 bg-background/95 bg-linear-to-b from-white/5 to-transparent shadow-sm backdrop-blur-xl backdrop-saturate-150 supports-backdrop-filter:bg-background/70">
      <nav
        aria-label="Navigation principale"
        className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 sm:px-8"
      >
        <SheetLink
          href="/personnages"
          aria-label="La Légende des Cinq Anneaux – Mes personnages"
          className="mr-auto flex items-center gap-3 rounded-lg text-primary outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <FiveRings className="w-12" />
          <span className="font-serif text-lg font-semibold tracking-wide">
            <span className="sm:hidden">L5R</span>
            <span className="hidden sm:inline">La Légende des Cinq Anneaux</span>
          </span>
        </SheetLink>
        <Button
          variant="ghost"
          size="icon"
          className={actionClassName}
          aria-label={status === "pending" ? "Déconnexion en cours" : "Se déconnecter"}
          title="Se déconnecter"
          disabled={status === "pending"}
          onClick={() => {
            if (!navigation?.intercept(signOut)) void signOut();
          }}
        >
          <LogOut aria-hidden="true" className="size-5" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Menu de navigation"
            render={<Button variant="ghost" size="icon" className={actionClassName} />}
          >
            <Menu aria-hidden="true" className="size-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-52 rounded-xl bg-popover/90 ring-primary/20 backdrop-blur-xl"
          >
            <DropdownMenuItem
              render={<SheetLink href="/personnages" />}
              className="h-10 gap-3 px-3"
            >
              <Users aria-hidden="true" />
              Mes personnages
            </DropdownMenuItem>
            <DropdownMenuItem render={<SheetLink href="/catalogue" />} className="h-10 gap-3 px-3">
              <BookOpen aria-hidden="true" />
              Catalogue
            </DropdownMenuItem>
            <DropdownMenuItem render={<SheetLink href="/mon-compte" />} className="h-10 gap-3 px-3">
              <CircleUserRound aria-hidden="true" />
              Mon compte
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
      {status === "error" && (
        <p role="alert" className="px-4 pb-3 text-center text-sm text-destructive">
          La déconnexion a échoué. Réessayez dans quelques instants.
        </p>
      )}
    </header>
  );
}
