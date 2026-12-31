"use client";

import { AcquisitionPicker } from "./acquisition-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import type { useSheetEditor } from "./sheet-editor";
import styles from "./character-sheet.module.css";

type Editor = ReturnType<typeof useSheetEditor>;

export function TechniquePicker({ editor, rank }: { editor: Editor; rank: number }) {
  const options = editor.techniques?.options ?? [];
  const retained = editor.techniques?.learned.filter((t) => t.insightRank > rank) ?? [];
  const { loss, resolveLoss } = editor;
  return (
    <>
      {retained.map((t) => (
        <p key={t.id} className="mt-2 border-l-2 border-amber-700 pl-2 text-sm font-medium">
          « {t.name} » conservée au-dessus du rang actuel (Réputation {t.insightRank}).
        </p>
      ))}
      <div className={`${styles.sectionActions} flex flex-wrap gap-2 empty:hidden`}>
        {editor.additions.slice(-1).map(({ id }) => (
          <button
            type="button"
            className={styles.actionButton}
            key={id}
            disabled={editor.pending}
            onClick={() => editor.undoTechnique(id)}
          >
            Annuler l’acquisition de {editor.techniques?.learned.find((t) => t.id === id)?.name}
          </button>
        ))}
        <AcquisitionPicker
          title="Acquérir une nouvelle technique"
          hint={`Rang de Réputation ${options[0]?.insightRank} · Choisissez une technique, puis enregistrez la fiche pour la conserver.`}
          confirm="Acquérir la technique"
          options={options}
          pending={editor.pending}
          acquire={(t) => editor.learnTechnique(t.id, t.insightRank)}
          details={(t) => (
            <>
              <strong>
                {t.schoolName} · Rang {t.schoolRank}
              </strong>
              {t.requirements && (
                <span className="font-medium">Voie alternative · {t.requirements}</span>
              )}
            </>
          )}
        />
      </div>
      <Dialog
        open={!!loss}
        onOpenChange={(value) => {
          if (!value) resolveLoss("cancel");
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"
          showCloseButton={false}
        >
          <DialogHeader>
            <DialogTitle>Perte de rang de Réputation</DialogTitle>
            <DialogDescription>
              Cette modification fera passer votre personnage du rang {loss?.before} au rang{" "}
              {loss?.after}.
            </DialogDescription>
          </DialogHeader>
          {loss && (
            <>
              {loss.affected.length > 0 && (
                <ul className="grid gap-1">
                  {loss.affected.map((t) => (
                    <li key={t.id}>
                      <strong>
                        Rang {t.insightRank} · {t.name}
                      </strong>
                      {!loss.saved.includes(t) && " (en cours d’acquisition)"}
                    </li>
                  ))}
                </ul>
              )}
              {loss.affected.length > loss.saved.length && (
                <p>Les acquisitions non enregistrées de ces rangs seront annulées.</p>
              )}
              {loss.saved.length > 0 && (
                <p>
                  {loss.saved.length === 1
                    ? "Souhaitez-vous retirer la technique acquise ou la conserver avec un avertissement sur la fiche ?"
                    : "Souhaitez-vous retirer les techniques acquises ou les conserver avec un avertissement sur la fiche ?"}
                </p>
              )}
              <DialogFooter className="sm:flex-wrap">
                <Button variant="outline" onClick={() => resolveLoss("cancel")}>
                  Annuler
                </Button>
                {loss.saved.length > 0 && (
                  <Button variant="outline" onClick={() => resolveLoss("keep")}>
                    {loss.saved.length === 1
                      ? "Conserver la technique"
                      : "Conserver les techniques"}
                  </Button>
                )}
                <Button variant="destructive" onClick={() => resolveLoss("drop")}>
                  {!loss.saved.length
                    ? "Confirmer la baisse"
                    : loss.saved.length === 1
                      ? "Retirer la technique"
                      : "Retirer les techniques"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
