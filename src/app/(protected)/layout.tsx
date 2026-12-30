import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { SheetNavigationProvider } from "@/features/character-sheet/sheet-navigation";
import { auth } from "@/lib/auth";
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
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  return (
    <SheetNavigationProvider>
      <Navbar />
      {children}
    </SheetNavigationProvider>
  );
}
