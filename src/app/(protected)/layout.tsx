import { Suspense, type ReactNode } from "react";

import { SheetNavigationProvider } from "@/features/character-sheet/sheet-navigation";
import { requireSession } from "@/lib/require-session";
import Loading from "../loading";
import { Navbar } from "./navbar";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <RequireSession>{children}</RequireSession>
    </Suspense>
  );
}

async function RequireSession({ children }: { children: ReactNode }) {
  await requireSession();

  return (
    <SheetNavigationProvider>
      <Navbar />
      {children}
    </SheetNavigationProvider>
  );
}
