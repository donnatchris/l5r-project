"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CatalogList, type Option } from "./catalog-list";
import { changeCatalog, openEditor } from "./actions";
import type { Field } from "./admin-fields";
import type { Slug } from "./admin-schema";

type Edit = { item: Option | null; remove: boolean };
export function AdminCatalog({ category, options }: { category: Slug; options: Option[] }) {
  const [edit, setEdit] = useState<Edit | null>(null);
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setEdit({ item: null, remove: false })}>
          <Plus aria-hidden />
          Ajouter une entrée
        </Button>
      </div>
      <CatalogList
        options={options}
        actions={(item) => (
          <div className="ml-auto flex gap-2">
            <Button
              variant="outline"
              aria-label={"Modifier " + item.name}
              onClick={() => setEdit({ item, remove: false })}
            >
              <Pencil aria-hidden />
              Modifier
            </Button>
            <Button
              variant="destructive"
              aria-label={"Supprimer " + item.name}
              onClick={() => setEdit({ item, remove: true })}
            >
              <Trash2 aria-hidden />
              Supprimer
            </Button>
          </div>
        )}
      />
      {edit && <Editor category={category} {...edit} close={() => setEdit(null)} />}
    </>
  );
}

function Editor({ category, item, remove, close }: Edit & { category: Slug; close: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Field[]>();
  const id = item?.id ?? null;
  useEffect(() => {
    if (remove) return;
    let active = true;
    openEditor({ category, id })
      .then((result) => {
        if (!active) return;
        if (result.fields) setFields(result.fields);
        else setError(result.error);
      })
      .catch(() => {
        if (active) setError("Formulaire indisponible.");
      });
    return () => {
      active = false;
    };
  }, [category, id, remove]);
  const title = remove
    ? "Supprimer cette entrée ?"
    : item
      ? "Modifier une entrée"
      : "Ajouter une entrée";
  function save(form: FormData) {
    setError(null);
    start(async () => {
      try {
        const result = await changeCatalog({ category, id }, remove ? "delete" : "save", form);
        if (result.error) {
          setError(result.error);
          return;
        }
        toast.success(
          remove ? "Entrée supprimée." : item ? "Modifications enregistrées." : "Entrée ajoutée.",
        );
        close();
      } catch {
        setError("Impossible de confirmer l’opération. Rechargez la page.");
      }
    });
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) close();
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        className={"max-h-[94dvh] overflow-y-auto " + (remove ? "sm:max-w-md" : "sm:max-w-2xl")}
      >
        <DialogHeader className="pr-6">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {remove
              ? `« ${item?.name} » sera retiré du catalogue. Cette action est irréversible.`
              : item
                ? `« ${item.name} » · Les changements seront visibles sur les fiches liées.`
                : "Les champs marqués d’un astérisque sont obligatoires."}
            {item &&
              !remove &&
              category === "familles" &&
              " Le nom et le type sont communs à tous les profils de cette famille."}
            {remove &&
              category === "competences" &&
              " Les spécialisations et capacités de maîtrise associées seront également supprimées."}
            {remove &&
              category === "ecoles" &&
              " Les affiliations, compétences de départ et prérequis associés seront également supprimés."}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(new FormData(event.currentTarget));
          }}
          className="grid min-w-0 gap-4"
        >
          {!remove &&
            (fields ? (
              <div className="grid max-h-[clamp(10rem,94dvh-16rem,55dvh)] min-w-0 auto-rows-max content-start gap-4 overflow-y-auto p-1 sm:grid-cols-2">
                {fields.map((field) => (
                  <FormField key={field.key} field={field} />
                ))}
              </div>
            ) : (
              !error && <p role="status">Chargement…</p>
            ))}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={close}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant={remove ? "destructive" : "default"}
              disabled={pending || (!remove && !fields)}
            >
              {pending ? "En cours…" : remove ? "Supprimer" : item ? "Enregistrer" : "Ajouter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const input =
  "w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 font-normal focus-visible:outline-ring";
function FormField({ field }: { field: Field }) {
  const { key: name, label, type, value, required, choices } = field;
  const title = label + (required ? " *" : "");
  if (type === "checkbox")
    return (
      <label className="flex items-center gap-2">
        <input type="checkbox" name={name} defaultChecked={value === "true"} />
        {label}
      </label>
    );
  if (type === "multiple")
    return (
      <fieldset className="min-w-0 rounded-lg border p-3 sm:col-span-2">
        <legend className="px-1 font-medium">{title}</legend>
        <div
          className={
            "grid grid-cols-2 gap-2 " +
            (name === "schoolIds" || name === "affiliationIds"
              ? "max-h-52 overflow-y-auto max-sm:grid-cols-1"
              : "sm:grid-cols-3")
          }
        >
          {choices?.map((choice) => (
            <label
              key={choice.id}
              className="flex min-h-7 cursor-pointer items-center gap-2 rounded px-1 hover:bg-primary/10"
            >
              <input
                className="size-4 shrink-0 accent-primary"
                type="checkbox"
                name={name}
                value={choice.id}
                defaultChecked={Array.isArray(value) && value.includes(choice.id)}
              />
              {choice.name}
            </label>
          ))}
        </div>
      </fieldset>
    );
  const props = { name, required, defaultValue: value, className: input };
  return (
    <label
      className={
        "grid min-w-0 content-start gap-1 font-medium " +
        (type === "textarea" || name === "name" ? "sm:col-span-2" : "")
      }
    >
      {title}
      {type === "textarea" ? (
        <textarea {...props} rows={name === "description" ? 6 : 3} />
      ) : type === "select" ? (
        <select {...props}>
          <option value="">{required ? "Choisir…" : "Aucun"}</option>
          {choices?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      ) : (
        <input {...props} type={type} step={name === "startingHonor" ? 0.1 : undefined} />
      )}
    </label>
  );
}
