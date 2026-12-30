import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { FiveRings } from "./five-rings";

export default function NotFound() {
  return (
    <main className="grid flex-1 place-content-center justify-items-center gap-4 p-6 text-center">
      <FiveRings className="mb-2 w-20" />
      <p className="text-sm font-medium tracking-widest text-primary">404</p>
      <h1 className="font-serif text-4xl tracking-tight">Page introuvable</h1>
      <Link href="/" className={buttonVariants({ variant: "outline", size: "lg" })}>
        Retour à l’accueil
      </Link>
    </main>
  );
}
