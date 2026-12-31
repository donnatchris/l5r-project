"use client";

import { Plus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SourceNote } from "@/features/character-builder/components/fields";
import type { Source } from "@/rules-engine/creation/character-catalog";
import { compareByRank, rankHeading } from "./acquisition-order";
import styles from "./character-sheet.module.css";

type Option = {
  id: string;
  name: string;
  description: string;
  source: Source;
};

type RankedOption = Option & ({ masteryLevel: number } | { schoolRank: number });

type AcquisitionProps<T extends RankedOption> = {
  confirm: string;
  options: T[];
  pending: boolean;
  details: (option: T) => ReactNode;
  unavailable?: (option: T) => string | undefined;
  acquire: (option: T) => boolean;
};

export function AcquisitionPicker<T extends RankedOption>({
  title,
  hint,
  confirm,
  options,
  pending,
  details,
  unavailable,
  acquire,
}: AcquisitionProps<T> & { title: string; hint: string }) {
  const [open, setOpen] = useState(false);
  const group = useId();
  const [choice, setChoice] = useState("");
  const selected = options.find((option) => option.id === choice);
  if (!options.length) return null;
  return (
    <>
      <button
        type="button"
        className={styles.actionButton}
        disabled={pending}
        aria-haspopup="dialog"
        onClick={() => {
          setChoice("");
          setOpen(true);
        }}
      >
        <Plus size={16} aria-hidden />
        {title}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
          <DialogHeader className="pr-6">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{hint}</DialogDescription>
          </DialogHeader>
          <div className="-m-1 grid gap-3 overflow-y-auto p-1">
            {[...options].sort(compareByRank).map((option, index, sorted) => {
              const reason = unavailable?.(option);
              return (
                <AcquisitionCard
                  key={option.id}
                  heading={rankHeading(option, sorted[index - 1])}
                  option={option}
                  details={details(option)}
                  reason={reason}
                >
                  <input
                    type="radio"
                    name={group}
                    value={option.id}
                    checked={choice === option.id}
                    disabled={!!reason}
                    onChange={() => setChoice(option.id)}
                    className="accent-primary"
                  />
                </AcquisitionCard>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button
              disabled={!selected || !!unavailable?.(selected) || pending}
              onClick={() => {
                if (selected && acquire(selected)) setOpen(false);
              }}
            >
              {confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AcquisitionCard({
  heading,
  option,
  details,
  reason,
  children,
}: {
  heading?: string | null;
  option: Option;
  details: ReactNode;
  reason?: string;
  children: ReactNode;
}) {
  return (
    <>
      {heading && (
        <h3 className="flex items-center gap-3 font-serif text-lg font-semibold text-primary after:h-px after:flex-1 after:bg-border">
          {heading}
        </h3>
      )}
      <label className="grid cursor-pointer gap-2 rounded-lg border p-4 hover:border-primary has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2 has-disabled:cursor-not-allowed has-disabled:border-border">
        <span className="flex items-center gap-3 font-serif text-xl">
          {children}
          {option.name}
        </span>
        {details}
        {reason && <span className="font-medium text-destructive">{reason}</span>}
        <span className="leading-relaxed whitespace-pre-line">{option.description}</span>
        <SourceNote source={option.source} />
      </label>
    </>
  );
}
