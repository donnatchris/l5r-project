import { BadgeCheck } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { auth } from "@/lib/auth";
import { DeleteAccountDialog } from "./delete-account-dialog";

export const metadata: Metadata = {
  title: "Mon compte · La Légende des Cinq Anneaux",
};

export default function AccountPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
      <h1 className="mb-6 font-serif text-4xl tracking-tight sm:text-5xl">Mon compte</h1>
      <Suspense fallback={<p role="status">Chargement du compte…</p>}>
        <AccountDetails />
      </Suspense>
    </main>
  );
}

async function AccountDetails() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const { name, email, emailVerified, createdAt } = session.user;

  return (
    <>
      <dl className="divide-y rounded-xl border border-primary/20 bg-card px-5 shadow-sm sm:px-6">
        <div className="py-5">
          <dt className="text-sm text-muted-foreground">Nom</dt>
          <dd className="mt-1 font-serif text-2xl wrap-anywhere text-primary">{name}</dd>
        </div>
        <div className="py-5">
          <dt className="text-sm text-muted-foreground">Adresse e-mail</dt>
          <dd className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <span className="wrap-anywhere">{email}</span>
            <span className="inline-flex items-center gap-1 text-sm text-primary">
              {emailVerified && <BadgeCheck aria-hidden="true" className="size-4" />}
              {emailVerified ? "Vérifiée" : "Non vérifiée"}
            </span>
          </dd>
        </div>
        <div className="py-5">
          <dt className="text-sm text-muted-foreground">Compte créé le</dt>
          <dd className="mt-1">
            <time dateTime={createdAt.toISOString()}>
              {createdAt.toLocaleDateString("fr-FR", {
                dateStyle: "long",
                timeZone: "Europe/Paris",
              })}
            </time>
          </dd>
        </div>
      </dl>
      <section className="mt-10">
        <h2 className="font-serif text-2xl">Suppression du compte</h2>
        <p className="mt-2 mb-4 text-sm leading-relaxed text-muted-foreground">
          Cette action effacera définitivement tous vos personnages, y compris les brouillons, vos
          campagnes et vos informations de compte.
        </p>
        <DeleteAccountDialog email={email} />
      </section>
    </>
  );
}
