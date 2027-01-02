import { attributeLabels } from "../character-builder/components/fields";
import { useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  categoryLabels,
  effectLabels,
  itemSchema,
  type Equipment,
  type Custom,
  type ItemInput,
} from "@/rules-engine/equipment-schema";
import type { Gear } from "@/rules-engine/equipment";
import styles from "./equipment.module.css";

export function EquipmentEditor({
  item,
  catalog,
  pending,
  error,
  close,
  save,
}: {
  item: Gear | null;
  catalog: Equipment[];
  pending: boolean;
  error: string;
  close: () => void;
  save: (value: ItemInput) => void;
}) {
  const [template, setTemplate] = useState(
    item?.equipmentId ??
      (item?.custom?.weapon ? "weapon" : item?.custom?.armor ? "armor" : item ? "other" : ""),
  );
  const [name, setName] = useState(item?.name ?? "");
  const [effects, setEffects] = useState<Custom["effects"]>(item?.custom?.effects ?? []);
  const [issue, setIssue] = useState("");
  const profile = catalog.find((c) => c.id === template);
  const custom = item?.custom;
  const skills = new Map(
    catalog.flatMap(
      (c) => c.rules?.attacks?.map((a) => [a.skillSlug, skillLabel(a.skillSlug)] as const) ?? [],
    ),
  );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const num = (key: string) => Number(form.get(key));
    const description = String(form.get("description") ?? "");
    const result = itemSchema.safeParse({
      name,
      quantity: num("quantity"),
      notes: form.get("notes"),
      equipmentId: profile?.id ?? null,
      custom:
        !profile || description.trim() || effects.length
          ? {
              description,
              effects,
              weapon:
                template === "weapon"
                  ? {
                      attribute: form.get("attribute"),
                      skillSlug: form.get("skillSlug"),
                      rolled: num("rolled"),
                      kept: num("kept"),
                      addStrength: form.has("strength"),
                    }
                  : undefined,
              armor:
                template === "armor"
                  ? { armorTnBonus: num("armor"), reduction: num("reduction") }
                  : undefined,
            }
          : null,
    });
    if (!result.success) {
      setIssue("Vérifiez les champs et les valeurs des effets.");
      return;
    }
    save(result.data);
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) close();
      }}
    >
      <DialogContent className={styles.dialog}>
        <DialogTitle>{item ? "Modifier l’objet" : "Ajouter un objet"}</DialogTitle>
        <DialogDescription>Les modifications ne concernent que ce personnage.</DialogDescription>
        <form onSubmit={submit}>
          <fieldset disabled={pending}>
            <label>
              Modèle ou création personnelle
              <select
                required
                value={template}
                onChange={(e) => {
                  const id = e.target.value;
                  setTemplate(id);
                  const next = catalog.find((c) => c.id === id);
                  if (!name || name === profile?.name) setName(next?.name ?? "");
                }}
              >
                <option value="" disabled>
                  Choisir un profil
                </option>
                <optgroup label="Créer sans modèle">
                  <option value="weapon">Arme personnalisée</option>
                  <option value="armor">Armure personnalisée</option>
                  <option value="other">Autre objet</option>
                </optgroup>
                {Object.entries(categoryLabels).map(([key, title]) => (
                  <optgroup key={key} label={title}>
                    {catalog
                      .filter((c) => c.category === key && !c.rules?.alwaysAvailable)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {profile && (
              <details>
                <summary>
                  {profile.name} · p. {profile.sourcePageStart} · {profile.priceText}
                </summary>
                {profile.description} {profile.specialRules}
              </details>
            )}
            <div className={styles.row}>
              <label>
                Nom
                <input
                  required
                  maxLength={150}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Quantité
                <input
                  name="quantity"
                  type="number"
                  min={1}
                  max={9999}
                  required
                  defaultValue={item?.quantity ?? 1}
                />
              </label>
            </div>
            {template === "weapon" && (
              <>
                <div className={styles.row}>
                  <label>
                    Compétence
                    <select name="skillSlug" defaultValue={custom?.weapon?.skillSlug ?? "kenjutsu"}>
                      {[...skills].map(([key, title]) => (
                        <option value={key} key={key}>
                          {title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Trait
                    <select name="attribute" defaultValue={custom?.weapon?.attribute}>
                      {Object.entries(traits).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className={styles.row}>
                  <label>
                    VD · dés lancés
                    <input
                      type="number"
                      min={0}
                      max={20}
                      name="rolled"
                      defaultValue={custom?.weapon?.rolled ?? 1}
                      required
                    />
                  </label>
                  <label>
                    VD · dés gardés
                    <input
                      type="number"
                      min={1}
                      max={20}
                      name="kept"
                      defaultValue={custom?.weapon?.kept ?? 1}
                      required
                    />
                  </label>
                </div>
                <label>
                  <input
                    type="checkbox"
                    name="strength"
                    defaultChecked={custom?.weapon?.addStrength ?? true}
                  />{" "}
                  Ajouter la Force aux dégâts
                </label>
              </>
            )}
            {template === "armor" && (
              <div className={styles.row}>
                <label>
                  Bonus au ND d’armure
                  <input
                    name="armor"
                    min={0}
                    max={100}
                    type="number"
                    defaultValue={custom?.armor?.armorTnBonus ?? 0}
                    required
                  />
                </label>
                <label>
                  Réduction
                  <input
                    name="reduction"
                    type="number"
                    min={0}
                    max={100}
                    defaultValue={custom?.armor?.reduction ?? 0}
                    required
                  />
                </label>
              </div>
            )}
            <label>
              {profile ? "Description complémentaire" : "Description et règles spéciales"}
              <textarea
                name="description"
                rows={2}
                maxLength={4000}
                defaultValue={custom?.description}
              />
            </label>
            <label>
              Notes
              <textarea name="notes" rows={2} maxLength={2000} defaultValue={item?.notes} />
            </label>
            <label>
              Effets prédéfinis
              <select
                value=""
                disabled={effects.length >= 20}
                onChange={(event) => {
                  const target = event.target.value as keyof typeof effectLabels;
                  setEffects([
                    ...effects,
                    { target, label: effectLabels[target], value: 1, conditional: false },
                  ]);
                }}
              >
                <option value="" disabled>
                  Ajouter un bonus à personnaliser
                </option>
                {Object.entries(effectLabels).map(([target, label]) => (
                  <option key={target} value={target}>
                    {label} +1
                  </option>
                ))}
              </select>
            </label>
            {effects.map((effect, i) => {
              function patch(value: Partial<typeof effect>) {
                setEffects(effects.map((e, j) => (j === i ? { ...e, ...value } : e)));
              }
              return (
                <div key={i} className={styles.effect}>
                  <label>
                    Nom de l’effet
                    <input
                      required
                      maxLength={80}
                      value={effect.label}
                      onChange={(e) => patch({ label: e.target.value })}
                    />
                  </label>
                  <div className={styles.row}>
                    <label>
                      Valeur modifiée
                      <select
                        value={effect.target}
                        onChange={(e) => patch({ target: e.target.value as typeof effect.target })}
                      >
                        {Object.entries(effectLabels).map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Bonus ou malus
                      <input
                        type="number"
                        required
                        min={-100}
                        max={100}
                        value={Number.isNaN(effect.value) ? "" : effect.value}
                        onChange={(e) => patch({ value: e.target.valueAsNumber })}
                      />
                    </label>
                  </div>
                  <div className={styles.actions}>
                    <label>
                      <input
                        type="checkbox"
                        checked={effect.conditional}
                        onChange={(e) => patch({ conditional: e.target.checked })}
                      />{" "}
                      Sur activation
                    </label>
                    <button
                      type="button"
                      onClick={() => setEffects(effects.filter((_, j) => i !== j))}
                    >
                      Retirer cet effet
                    </button>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              disabled={effects.length >= 20}
              onClick={() =>
                setEffects([
                  ...effects,
                  {
                    target:
                      template === "armor" || profile?.category === "ARMOR" ? "armor" : "attack",
                    label: "",
                    value: 1,
                    conditional: false,
                  },
                ])
              }
            >
              + Ajouter un modificateur
            </button>
            <small>
              Les effets défensifs nécessitent d’équiper l’objet. Pour les jets, les bonus de l’arme
              utilisée se cumulent avec ceux des autres objets équipés, sauf les autres armes.
            </small>
            {(issue || error) && <p role="alert">{issue || error}</p>}
            <div className={styles.actions}>
              <button type="button" onClick={close}>
                Annuler
              </button>
              <button className={styles.primary} type="submit">
                {pending ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export const traits = attributeLabels;
const labels: Record<string, string> = {
  "chain-weapons": "Armes à chaîne",
  "heavy-weapons": "Armes lourdes",
  staves: "Bâtons",
  athletics: "Athlétisme",
  spears: "Lances",
  knives: "Couteaux",
  polearms: "Armes d’hast",
  "war-fan": "Éventail de guerre",
  jiujutsu: "Jiujutsu",
  kenjutsu: "Kenjutsu",
  ninjutsu: "Ninjutsu",
  kyujutsu: "Kyujutsu",
};
export function skillLabel(slug: string) {
  return labels[slug] ?? slug;
}
