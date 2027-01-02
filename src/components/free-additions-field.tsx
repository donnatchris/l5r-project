import type { ComponentProps } from "react";

export function FreeAdditionsField(props: ComponentProps<"input">) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm font-medium">
      <input {...props} type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" />
      <span className="grid gap-1">
        Autoriser l’ajout libre de capacités
        <small className="font-normal">
          Permet d’ajouter des sorts, des katas, des tatouages, des kiho et des techniques sans
          vérifier les prérequis, y compris depuis les livres non sélectionnés.
        </small>
      </span>
    </label>
  );
}
