import { ArrowLeft } from "lucide-react";

import { SheetLink } from "@/features/character-sheet/sheet-navigation";
import { cn } from "@/lib/utils";

export function MenuLink({ className }: { className?: string }) {
  return (
    <SheetLink
      href="/accueil"
      className={cn(
        "flex min-h-8 w-fit items-center gap-2 font-sans text-[0.85rem] font-[650] text-primary underline-offset-[0.2em] outline-offset-3 hover:underline focus-visible:outline-2",
        className,
      )}
    >
      <ArrowLeft aria-hidden="true" size={16} />
      Retour au menu
    </SheetLink>
  );
}
