import { coreSourcebookId, type SourcebookOption } from "@/rules-engine/sourcebooks";

export function SourcebooksField({
  books,
  selected,
  disabled,
}: {
  books: SourcebookOption[];
  selected: string[];
  disabled?: boolean;
}) {
  return (
    <fieldset
      className="col-span-full grid gap-2 rounded-lg border p-4 text-sm"
      disabled={disabled}
    >
      <legend className="px-1 font-medium">Sources autorisées</legend>
      {books.map(({ id, name }) => (
        <label key={id} className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-1 accent-primary"
            name="allowedSourcebookIds"
            value={id}
            defaultChecked={selected.includes(id)}
          />
          {id === coreSourcebookId ? "Livre de base" : name}
        </label>
      ))}
      <small>
        Choisissez au moins un livre. Seuls les choix issus de ces sources seront proposés, y
        compris pour les ajouts libres.
      </small>
    </fieldset>
  );
}
