"use client";

import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deleteAccount } from "./actions";

export function DeleteAccountDialog({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const password = new FormData(event.currentTarget).get("password");
    if (typeof password !== "string") return;
    setPending(true);
    setError(null);
    try {
      const result = await deleteAccount(email, password);
      if (!result.error) {
        window.location.replace("/");
        return;
      }
      setError(result.error);
    } catch {
      setError("Impossible de confirmer la suppression. Rechargez la page et réessayez.");
    }
    setPending(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setError(null);
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button variant="destructive" className="h-11 px-4" />}>
        <Trash2 aria-hidden="true" />
        Supprimer mon compte
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Supprimer mon compte ?</DialogTitle>
          <DialogDescription className="leading-relaxed">
            Le compte <strong className="wrap-anywhere text-foreground">{email}</strong> et toutes
            ses données (personnages, brouillons et campagnes) seront définitivement supprimés. Vous
            serez déconnecté de tous vos appareils.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={confirm} className="grid gap-4">
          <label className="grid gap-2">
            Mot de passe actuel
            <Input
              className="h-11"
              type="password"
              name="password"
              autoComplete="current-password"
              required
              disabled={pending}
            />
          </label>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" className="h-11" disabled={pending} />}>
              Annuler
            </DialogClose>
            <Button type="submit" variant="destructive" className="h-11" disabled={pending}>
              {pending ? "Suppression en cours…" : "Supprimer définitivement"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
