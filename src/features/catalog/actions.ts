"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { CatalogError, targetSchema, type Target } from "./admin-schema";
import { removeEntry, requireAdmin, saveEntry } from "./admin-service";
import { editorFields } from "./admin-fields";

function message(error: unknown) {
  if (error instanceof CatalogError) return error.message;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return "Ce rang ou cet identifiant existe déjà.";
    if (["P2003", "P2014"].includes(error.code))
      return "Une fiche ou une autre entrée dépend de ces données, ou une référence n’existe plus.";
    if (error.code === "P2025") return "Cette entrée n’existe plus dans cette rubrique.";
    if (error.code === "P2034") return "Le catalogue a changé. Rechargez la page puis réessayez.";
  }
  return "Opération impossible. Rechargez le catalogue et réessayez.";
}

async function authorize() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new CatalogError("Veuillez vous reconnecter.");
  return session.user.id;
}

export async function openEditor(target: Target) {
  try {
    const user = await authorize();
    await requireAdmin(prisma, user);
    return { fields: await editorFields(prisma, targetSchema.parse(target)) };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function changeCatalog(target: Target, action: "save" | "delete", form: FormData) {
  try {
    const user = await authorize();
    const entry = targetSchema.parse(target);
    await prisma.$transaction(
      async (tx) => {
        await requireAdmin(tx, user);
        if (action === "delete") await removeEntry(tx, entry);
        else if (action === "save" && form instanceof FormData) await saveEntry(tx, entry, form);
        else throw new CatalogError("Opération inconnue.");
      },
      { isolationLevel: "Serializable", timeout: 15000 },
    );
    revalidatePath("/catalogue", "layout");
    return { error: null };
  } catch (error) {
    return { error: message(error) };
  }
}
