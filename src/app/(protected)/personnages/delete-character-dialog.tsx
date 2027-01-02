"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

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
import { deleteCharacter } from "./actions";

export function DeleteCharacterDialog({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await deleteCharacter(id);
        if (result.error) {
          setError(result.error);
          return;
        }
        setOpen(false);
        toast.success("Personnage supprimé.");
      } catch {
        setError("Impossible de confirmer la suppression. Rechargez la page et réessayez.");
      }
    });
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
      <DialogTrigger
        aria-label={`Supprimer « ${name} »`}
        title="Supprimer le personnage"
        render={
          <Button
            variant="ghost"
            size="icon"
            className="-mt-1 -mr-1 size-11 rounded-full text-white hover:bg-red-500/15 hover:text-red-400 focus-visible:ring-white dark:hover:bg-red-500/15"
          />
        }
      >
        <Trash2 aria-hidden="true" className="size-5" />
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Supprimer ce personnage ?</DialogTitle>
          <DialogDescription className="leading-relaxed">
            La fiche de <strong className="wrap-anywhere text-foreground">{name}</strong> et toute
            sa progression seront définitivement supprimées.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" className="h-11" disabled={pending} />}>
            Annuler
          </DialogClose>
          <Button variant="destructive" className="h-11" disabled={pending} onClick={confirm}>
            {pending ? "Suppression en cours…" : "Supprimer définitivement"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
