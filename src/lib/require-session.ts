import { navigation } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";

export async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    // Une redirection pendant le préchargement interrompt la validation de l’interface.
    await navigation();
    redirect("/login");
  }

  return session;
}
