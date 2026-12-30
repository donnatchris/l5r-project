"use client";

import { Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { showToast } from "@/components/ui/sonner";
import {
  emptySheetDraft,
  previewSheetDraft,
  sheetDraftSchema,
  type EmphasisChoice,
  type SheetDraft,
  type SheetDraftBase,
  type SheetPreview,
  type Step,
} from "@/rules-engine/progression/sheet-draft";

import { saveSheetAction } from "./actions";
import { useDraftHistory } from "./draft-history";
import styles from "./character-sheet.module.css";
import { sheetNameSchema, type StepTarget } from "./schemas";
import { useSheetNavigation } from "./sheet-navigation";

type Leave = () => void;
type Editing = { base: SheetDraftBase; revision: string; draft: SheetDraft; preview: SheetPreview };

export function useSheetEditor(id: string, base: SheetDraftBase, revision: string) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [destination, setDestination] = useState<Leave | null>(null);
  const [pending, setPending] = useState(false);
  const navigation = useSheetNavigation();
  const leaving = useRef(false);
  const saving = useRef(false);
  const dirty = editing?.preview.dirty ?? false;
  const releaseHistory = useDraftHistory(dirty, (leave) => {
    if (!saving.current) setDestination(() => leave);
  });

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    const uninstall = navigation?.install((leave) => {
      if (leaving.current) return false;
      if (!saving.current) setDestination(() => leave);
      return true;
    });
    window.addEventListener("beforeunload", warn);
    return () => {
      uninstall?.();
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty, navigation]);

  function begin() {
    const preview = previewSheetDraft(base, emptySheetDraft);
    if (preview.error !== undefined) {
      showToast(preview.error, "error");
      return;
    }
    leaving.current = false;
    setEditing({ base, revision, draft: emptySheetDraft, preview });
  }

  function change(draft: SheetDraft, invalidMessage: string) {
    if (!editing || saving.current) return false;
    const parsed = sheetDraftSchema.safeParse(draft);
    if (!parsed.success) {
      showToast(invalidMessage, "error");
      return false;
    }
    const preview = previewSheetDraft(editing.base, parsed.data);
    if (preview.error !== undefined) {
      showToast(preview.error, "error");
      return false;
    }
    setEditing({ ...editing, draft: parsed.data, preview });
    return true;
  }

  function step(target: StepTarget, delta: Step) {
    if (!editing) return;
    const { draft, preview } = editing;
    switch (target.kind) {
      case "social":
        change(
          {
            ...draft,
            social: {
              ...draft.social,
              [target.score]: (preview.social[target.score] ?? 0) + delta,
            },
          },
          "Le score doit rester entre 0 et 10.",
        );
        break;
      case "xp":
        change({ ...draft, xp: draft.xp + delta }, "Le solde d’XP dépasse la limite autorisée.");
        break;
      case "attribute": {
        const rank = preview.attributes[target.attribute];
        if (rank !== undefined)
          change(
            {
              ...draft,
              attributes: { ...draft.attributes, [target.attribute]: rank + delta },
            },
            "Le rang du Trait doit rester entre 2 et 10.",
          );
        break;
      }
      case "skill": {
        const rank = preview.acquired.find(({ id }) => id === target.skillId)?.rank;
        if (rank !== undefined)
          change(
            {
              ...draft,
              skills: { ...draft.skills, [target.skillId]: rank + delta },
            },
            "Le rang de compétence doit rester entre 0 et 10.",
          );
        break;
      }
    }
  }

  function finish(leave?: Leave) {
    leaving.current = true;
    setEditing(null);
    setDestination(null);
    releaseHistory(leave);
  }

  async function save(leave?: Leave) {
    if (!editing?.preview.dirty || saving.current) return;
    const name = editing.preview.nameChange;
    if (name !== undefined && !sheetNameSchema.safeParse(name).success) {
      showToast("Renseignez le nom du personnage.", "error");
      return;
    }
    saving.current = true;
    setPending(true);
    try {
      const result = await saveSheetAction(id, {
        draft: { ...editing.draft, name },
        revision: editing.revision,
      });
      if (result.error) {
        showToast(result.error, "error");
        return;
      }
      finish(leave);
      showToast("Modifications enregistrées.", "success");
      if (result.notice) showToast(result.notice);
    } catch {
      showToast("L’enregistrement a échoué. Votre brouillon est toujours ouvert.", "error");
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return {
    active: editing !== null,
    preview: editing?.preview,
    name: editing?.draft.name ?? editing?.base.name ?? base.name ?? "",
    rename: (name: string) => {
      if (editing)
        change({ ...editing.draft, name }, "Le nom peut contenir jusqu’à 100 caractères.");
    },
    catalog: editing?.base.training?.catalog ?? [],
    dirty,
    pending,
    destination,
    step,
    begin,
    save,
    discard: finish,
    stay: () => setDestination(null),
    close: () => (dirty ? setDestination(() => () => {}) : finish()),
    buySkill: (skillId: string) =>
      editing
        ? change(
            {
              ...editing.draft,
              skills: { ...editing.draft.skills, [skillId]: 1 },
            },
            "Choisissez une compétence disponible.",
          )
        : false,
    buyEmphasis: (skillId: string, choice: EmphasisChoice) =>
      editing
        ? change(
            {
              ...editing.draft,
              emphases: [...editing.draft.emphases, { skillId, choice }],
            },
            "Choisissez une spécialisation valide.",
          )
        : false,
  };
}

export function SheetEditToolbar({ editor }: { editor: ReturnType<typeof useSheetEditor> }) {
  const { active, dirty, pending, destination } = editor;
  return (
    <>
      <div className={styles.editToolbar}>
        {dirty && (
          <span className={styles.draftLabel} role="status">
            Brouillon · modifications non enregistrées
          </span>
        )}
        {active ? (
          <>
            <button
              type="button"
              className={styles.actionButton}
              onClick={editor.close}
              disabled={pending}
            >
              Quitter l’édition
            </button>
            {dirty && (
              <button
                type="button"
                className={`${styles.actionButton} ${styles.saveButton}`}
                onClick={() => editor.save()}
                disabled={pending}
              >
                {pending ? "Enregistrement…" : "Enregistrer les modifications"}
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            className={`${styles.actionButton} ${styles.saveButton}`}
            onClick={editor.begin}
          >
            <Pencil size={16} aria-hidden="true" />
            Modifier la fiche
          </button>
        )}
      </div>
      <Dialog
        open={destination !== null}
        onOpenChange={(open) => {
          if (!open && !pending) editor.stay();
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Modifications non enregistrées</DialogTitle>
            <DialogDescription>
              Que souhaitez-vous faire du brouillon de cette fiche ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:flex-wrap">
            <Button type="button" variant="outline" disabled={pending} onClick={editor.stay}>
              Continuer l’édition
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => editor.discard(destination ?? undefined)}
            >
              Quitter sans enregistrer
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => editor.save(destination ?? undefined)}
            >
              {pending ? "Enregistrement…" : "Enregistrer et quitter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
