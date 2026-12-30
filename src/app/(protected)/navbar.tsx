"use client";

import { LogOut, Menu, Users } from "lucide-react";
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
    <header className="sticky top-0 z-40 border-b border-primary/25 bg-card">
      <nav
        aria-label="Navigation principale"
        className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-8"
      >
        <SheetLink
          href="/personnages"
          aria-label="Mes personnages"
          className="rounded-full outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <FiveRings className="w-12" />
        </SheetLink>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-11 text-primary"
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
            render={<Button variant="ghost" size="icon" className="size-11" />}
          >
            <Menu aria-hidden="true" className="size-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem
              render={<SheetLink href="/personnages" />}
              className="h-10 gap-3 px-3"
            >
              <Users aria-hidden="true" />
              Mes personnages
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
