"use client";

import type {
  CampaignOptions,
  TraitAcquisition,
} from "@/rules-engine/progression/trait-acquisition";
import type { KihoChoice } from "@/rules-engine/kihos";
import { type TattooAction, type TattooChoice } from "@/rules-engine/tattoos";
import { ArrowRight, Pencil, Save, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { cinzel } from "@/app/fonts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { StartingSpellAddition } from "@/rules-engine/creation/character-rules";
import { showToast } from "@/components/ui/sonner";
import {
  emptySheetDraft,
  previewSheetDraft,
  prepareRankChange,
  questionAnswerLimit,
  sheetDraftSchema,
  type FreeAddition,
  type EmphasisChoice,
  type SheetDraft,
  type SheetDraftBase,
  type SheetPreview,
  type SocialScore,
  type Step,
} from "@/rules-engine/progression/sheet-draft";

import { saveSheetAction } from "./actions";
import { useDraftHistory } from "./draft-history";
import styles from "./character-sheet.module.css";
import { sheetNameSchema, type StepTarget } from "./schemas";
import { useSheetNavigation } from "./sheet-navigation";

type Leave = () => void;
type Editing = { base: SheetDraftBase; revision: string; draft: SheetDraft; preview: SheetPreview };

function beginEditing(base: SheetDraftBase, revision: string) {
  const preview = previewSheetDraft(base, emptySheetDraft);
  return preview.error === undefined ? { base, revision, draft: emptySheetDraft, preview } : null;
}

export function useSheetEditor(
  id: string,
  base: SheetDraftBase,
  revision: string,
  afterCreation: boolean,
) {
  const initial = useMemo(() => beginEditing(base, revision), [base, revision]);
  const [session, setEditing] = useState<Editing | null>(afterCreation ? initial : null);
  // A settings change refreshes the available catalogs, even in edit mode.
  const editing =
    session && !session.preview.dirty && session.revision !== revision ? initial : session;
  const [spellRank, setSpellRank] = useState<number>();
  const [loss, setLoss] = useState<ReturnType<typeof prepareRankChange>["loss"]>();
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
    leaving.current = false;
    setEditing(initial);
  }

  function change(draft: SheetDraft, invalidMessage: string, current = editing, confirmed = false) {
    if (!current || saving.current) return false;
    const parsed = sheetDraftSchema.safeParse(draft);
    if (!parsed.success) {
      showToast(invalidMessage, "error");
      return false;
    }
    let next = parsed.data;
    if (
      !confirmed &&
      (draft.attributes !== current.draft.attributes || draft.skills !== current.draft.skills)
    ) {
      const proposed = prepareRankChange(current.base, current.preview, next);
      if (proposed.loss) {
        setLoss(proposed.loss);
        return false;
      }
      next = proposed.draft;
    }
    const preview = previewSheetDraft(current.base, next);
    if (preview.error !== undefined) {
      showToast(preview.error, "error");
      return false;
    }
    setEditing({ ...current, draft: next, preview });
    const previousRank = current.preview.insight?.insightRank;
    const rank = preview.insight?.insightRank;
    if (previousRank !== undefined && rank !== undefined && rank > previousRank) {
      const grant = preview.rankSpells.groups.find((group) => group.insightRank > previousRank);
      let message = `Rang de Réputation ${rank} atteint !`;
      if (grant) {
        message +=
          grant.remaining === 1
            ? " Vous pouvez choisir un sort gratuit."
            : ` Vous pouvez choisir ${grant.remaining} sorts gratuits.`;
        setSpellRank(grant.insightRank);
      } else if (preview.techniques.options.length) {
        message += " Vous pouvez acquérir une nouvelle technique dans la section « Techniques ».";
      }
      if (
        preview.tattoos.groups.some(
          (g) => g.schoolRank > current.preview.tattoos.rank && g.remaining,
        )
      )
        message += " De nouveaux tatouages sont disponibles.";
      const grants = preview.kihos.groups.reduce(
        (n, g) => n + (g.insightRank && g.insightRank > previousRank ? g.remaining : 0),
        0,
      );
      if (grants) message += " " + grants + " kiho gratuits à choisir dans la section « Kiho ».";
      showToast(message, "success");
    }
    return true;
  }

  function step(target: StepTarget, delta: Step) {
    if (!editing) return;
    const { draft, preview } = editing;
    switch (target.kind) {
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
    tattoos: (editing ?? initial)?.preview.tattoos,
    chooseTattoos: (tattoos: TattooChoice[]) => {
      const current = editing ?? initial;
      if (!current) return false;
      leaving.current = false;
      return change({ ...current.draft, tattoos }, "Vérifiez les tatouages.", current);
    },
    trackTattoo: async (tattooAction: TattooAction) => {
      if (saving.current || editing) return;
      saving.current = true;
      setPending(true);
      try {
        const result = await saveSheetAction(id, {
          revision,
          draft: { ...emptySheetDraft, tattooAction },
        });
        if (result.error) showToast(result.error, "error");
      } catch {
        showToast("Échec du suivi du tatouage.", "error");
      } finally {
        saving.current = false;
        setPending(false);
      }
    },
    kihos: (editing ?? initial)?.preview.kihos,
    kihoChoices: editing?.draft.kihos ?? [],
    chooseKihos: (kihos: KihoChoice[]) => {
      const current = editing ?? initial;
      if (!current) return false;
      leaving.current = false;
      return change({ ...current.draft, kihos }, "Vérifiez les kiho sélectionnés.", current);
    },
    addTrait: (campaign: CampaignOptions, acquisition: TraitAcquisition) => {
      if (!editing || saving.current) return ["Édition indisponible."];
      const draft = sheetDraftSchema.safeParse({
        ...editing.draft,
        acquisitions: [...(editing.draft.acquisitions ?? []), acquisition],
      });
      if (!draft.success) return ["Vérifiez les données de l’acquisition."];
      const base = { ...editing.base, campaign };
      const preview = previewSheetDraft(base, draft.data);
      if (preview.error !== undefined) return [preview.error];
      setEditing({ ...editing, base, draft: draft.data, preview });
      return [];
    },
    removeTrait: (index: number) =>
      editing &&
      change(
        {
          ...editing.draft,
          acquisitions: editing.draft.acquisitions?.filter((_, i) => i !== index),
        },
        "Impossible de retirer l’acquisition.",
      ),
    freeAdditions: editing?.draft.freeAdditions ?? [],
    addFree: ({ kind, id, slug, name, cost }: FreeAddition) => {
      const current = editing ?? initial;
      if (!current) return false;
      leaving.current = false;
      return change(
        {
          ...current.draft,
          freeAdditions: [...(current.draft.freeAdditions ?? []), { kind, id, slug, name, cost }],
        },
        "Vérifiez l’ajout libre.",
        current,
      );
    },
    removeFree: (item: FreeAddition) =>
      editing &&
      change(
        {
          ...editing.draft,
          freeAdditions: editing.draft.freeAdditions?.filter((entry) => entry !== item),
        },
        "Vérifiez les ajouts libres.",
      ),
    spellRank,
    setSpellRank,
    rankSpells: (editing ?? initial)?.preview.rankSpells,
    addRankSpells: (insightRank: number, slugs: string[]) => {
      const current = editing ?? initial;
      if (!current) return false;
      leaving.current = false;
      return change(
        {
          ...current.draft,
          rankSpells: [
            ...(current.draft.rankSpells ?? []),
            ...slugs.map((slug) => ({ insightRank, slug })),
          ],
        },
        "Vérifiez les sorts choisis.",
        current,
      );
    },
    removeRankSpell: (slug: string) => {
      if (editing)
        change(
          {
            ...editing.draft,
            rankSpells: editing.draft.rankSpells?.filter((s) => s.slug !== slug),
          },
          "Vérifiez les sorts choisis.",
        );
    },
    techniques: (editing ?? initial)?.preview.techniques,
    additions: editing?.draft.techniques?.add ?? [],
    learnTechnique: (id: string, insightRank: number) => {
      const current = editing ?? initial;
      if (!current) return false;
      const { add = [], remove = [] } = current.draft.techniques ?? {};
      leaving.current = false;
      return change(
        { ...current.draft, techniques: { add: [...add, { id, insightRank }], remove } },
        "Vérifiez la technique choisie.",
        current,
      );
    },
    undoTechnique: (id: string) => {
      if (!editing?.draft.techniques) return;
      const { add, remove } = editing.draft.techniques;
      change(
        { ...editing.draft, techniques: { add: add.filter((t) => t.id !== id), remove } },
        "Vérifiez les techniques.",
      );
    },
    loss,
    resolveLoss: (decision: "keep" | "drop" | "cancel") => {
      if (loss && decision !== "cancel")
        change(loss[decision], "Vérifiez le nouveau rang.", editing, true);
      setLoss(undefined);
    },
    adjustPoints: (score: SocialScore | "xp", points: number) => {
      if (!editing) return false;
      const { draft, base } = editing;
      if (score === "xp")
        return change({ ...draft, xp: points }, "Le solde d’XP dépasse la limite autorisée.");
      const social = { ...draft.social };
      if (points === 0) delete social[score];
      else social[score] = (base.social[score] ?? 0) + points;
      return change({ ...draft, social }, "Le score doit rester entre 0 et 10.");
    },
    preview: editing?.preview,
    name: editing?.draft.name ?? editing?.base.name ?? base.name ?? "",
    rename: (name: string) => {
      if (editing)
        change({ ...editing.draft, name }, "Le nom peut contenir jusqu’à 100 caractères.");
    },
    notes: editing?.draft.notes ?? (editing?.base ?? base).notes ?? "",
    updateNotes: (notes: string) => {
      if (editing) change({ ...editing.draft, notes }, "Vérifiez le texte des notes.");
    },
    questionAnswers: {
      ...(editing?.base ?? base).questionAnswers,
      ...editing?.draft.questionAnswers,
    },
    answerLimit: (position: number) =>
      questionAnswerLimit((editing?.base ?? base).questionAnswers?.[position]),
    answerQuestion: (position: number, text: string) => {
      if (editing)
        change(
          {
            ...editing.draft,
            questionAnswers: { ...editing.draft.questionAnswers, [position]: text },
          },
          "Vérifiez le texte de la réponse.",
        );
    },
    catalog: editing?.base.training?.catalog ?? [],
    availableKatas:
      (editing ?? initial)?.preview.eligibleKatas.filter(
        ({ id }) =>
          !editing?.preview.katas.some((kata) => kata.id === id) &&
          !editing?.draft.freeAdditions?.some((item) => item.kind === "kata" && item.id === id),
      ) ?? [],
    buyKata: (id: string) => {
      const current = editing ?? initial;
      if (!current) return false;
      leaving.current = false;
      return change(
        { ...current.draft, katas: [...(current.draft.katas ?? []), id] },
        "Choisissez un kata disponible.",
        current,
      );
    },
    removeKata: (id: string) => {
      if (editing)
        change(
          { ...editing.draft, katas: editing.draft.katas?.filter((kata) => kata !== id) },
          "Vérifiez les katas.",
        );
    },
    startingSpells: editing?.draft.startingSpells,
    addStartingSpells: (spells: StartingSpellAddition[]) =>
      editing &&
      change(
        { ...editing.draft, startingSpells: [...(editing.draft.startingSpells ?? []), ...spells] },
        "Vérifiez les sorts de départ.",
      ),
    removeStartingSpell: (slug: string) => {
      if (editing)
        change(
          {
            ...editing.draft,
            startingSpells: editing.draft.startingSpells?.filter((spell) => spell.slug !== slug),
          },
          "Vérifiez les sorts de départ.",
        );
    },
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

export function SheetCreationDialog() {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("creation") !== "1") return;
    url.searchParams.delete("creation");
    window.history.replaceState(null, "", url);
  }, []);

  return (
    <Dialog defaultOpen disablePointerDismissal>
      <DialogContent showCloseButton={false} className={styles.creationDialog}>
        <DialogHeader className={styles.creationHeader}>
          <DialogTitle className={cinzel.className}>Personnage créé</DialogTitle>
          <DialogDescription>
            Votre fiche contient déjà les éléments de base de votre personnage.
          </DialogDescription>
        </DialogHeader>
        <p className={styles.creationInstructions}>
          <strong>Remplissez les champs restants</strong> (choix des sorts pour les shugenjas, kihos
          ou tatouages pour les moines, etc), achetez avantages et désavantages et{" "}
          <strong>dépensez vos XP de départ</strong>.
        </p>
        <p className={styles.creationInstructions}>
          Finalisez votre personnage en répondant au <strong>jeu des vingt questions</strong> pour
          créer son background.
        </p>
        <p className={styles.creationInstructions}>
          Dans l'onglet équipement, n'oubliez pas de{" "}
          <strong>cocher le matériel actuellement équipé</strong>, notamment l'armure portée afin
          que celle-ci soit prise en compte dans le calcul du ND d'armure.
        </p>
        <p className={styles.creationInstructions}>
          Vous pouvez avancer à votre rythme et reprendre la fiche plus tard.
        </p>
        <div className={styles.creationReminder}>
          <Save size={22} aria-hidden="true" />
          <div>
            <strong>Enregistrez avant de fermer</strong>
            <p>
              En mode édition, pensez à cliquer sur "Enregistrer les modifications" pour retrouver
              votre progression la prochaine fois.
            </p>
          </div>
        </div>
        <DialogClose render={<Button className={styles.creationContinue} />}>
          Continuer sur la fiche
          <ArrowRight aria-hidden="true" />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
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
              title="Quitter l’édition"
              onClick={editor.close}
              disabled={pending}
            >
              <X size={18} aria-hidden className={styles.mobileIcon} />
              <span className={styles.toolbarText}>Quitter l’édition</span>
            </button>
            {dirty && (
              <button
                type="button"
                className={`${styles.actionButton} ${styles.saveButton}`}
                title="Enregistrer les modifications"
                onClick={() => editor.save()}
                disabled={pending}
              >
                <Save size={18} aria-hidden className={styles.mobileIcon} />
                <span className={styles.toolbarText}>
                  {pending ? "Enregistrement…" : "Enregistrer les modifications"}
                </span>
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
            <span>
              Modifier<span className={styles.modifySuffix}> la fiche</span>
            </span>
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
