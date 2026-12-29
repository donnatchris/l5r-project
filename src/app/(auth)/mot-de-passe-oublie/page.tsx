import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPasswordPage({ searchParams }: PageProps<"/mot-de-passe-oublie">) {
  return (
    <Suspense fallback={<p role="status">Chargement du formulaire…</p>}>
      <PasswordForm searchParams={searchParams} />
    </Suspense>
  );
}

async function PasswordForm({
  searchParams,
}: Pick<PageProps<"/mot-de-passe-oublie">, "searchParams">) {
  const { token, error } = await searchParams;

  if (!error && typeof token === "string" && token) {
    return <AuthForm key={token} mode="reset" token={token} />;
  }

  return <AuthForm mode="forgot" invalidLink={Boolean(error || token !== undefined)} />;
}
