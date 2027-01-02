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

import { CatalogList, type Option } from "../catalog/catalog-list";
import styles from "./character-sheet.module.css";

type AcquisitionProps<T extends Option> = {
  confirm: string;
  options: T[];
  pending: boolean;
  details?: (option: T) => ReactNode;
  unavailable?: (option: T) => string | undefined;
};

export function AcquisitionPicker<T extends Option>({
  title,
  hint,
  acquire,
  ...props
}: AcquisitionProps<T> & { title: string; hint: string; acquire: (option: T) => boolean }) {
  const [open, setOpen] = useState(false);
  if (!props.options.length) return null;
  return (
    <>
      <button
        type="button"
        className={styles.actionButton}
        disabled={props.pending}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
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
          {open && (
            <AcquisitionSelection
              {...props}
              onConfirm={(option) => {
                if (acquire(option)) setOpen(false);
              }}
              close={() => setOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AcquisitionSelection<T extends Option>({
  confirm,
  options,
  pending,
  details,
  unavailable,
  onConfirm,
  close,
}: AcquisitionProps<T> & { close: () => void; onConfirm: (option: T) => void }) {
  const group = useId();
  const [choice, setChoice] = useState("");
  const selected = options.find((option) => option.id === choice);
  return (
    <>
      <CatalogList
        options={options}
        details={details}
        unavailable={unavailable}
        control={(option) => (
          <input
            type="radio"
            name={group}
            value={option.id}
            checked={choice === option.id}
            disabled={!!unavailable?.(option)}
            onChange={() => setChoice(option.id)}
            className="size-4 shrink-0 accent-primary"
          />
        )}
      />
      <DialogFooter className="sm:flex-wrap sm:items-center">
        {selected && (
          <strong role="status" className="mr-auto min-w-0 wrap-anywhere">
            {selected.name}
          </strong>
        )}
        <Button variant="outline" onClick={close}>
          Annuler
        </Button>
        <Button
          disabled={!selected || !!unavailable?.(selected) || pending}
          onClick={() => {
            if (selected) onConfirm(selected);
          }}
        >
          {confirm}
        </Button>
      </DialogFooter>
    </>
  );
}
