"use client";

import Link from "next/link";
import { useState, type ComponentProps, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

const resetPath = "/mot-de-passe-oublie";
const linkClass =
  "font-medium text-primary underline-offset-4 hover:underline focus-visible:underline";
const invalidLinkMessage = "Ce lien est invalide ou a expiré.";
const email = z.string().trim().pipe(z.email("Saisissez une adresse e-mail valide."));
const newPassword = z
  .string()
  .min(8, "Saisissez au moins 8 caractères.")
  .max(128, "Saisissez au maximum 128 caractères.");

const formSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("login"),
    email,
    password: z.string().min(1, "Saisissez votre mot de passe."),
  }),
  z.object({
    mode: z.literal("signup"),
    name: z.string().trim().min(1, "Saisissez votre nom."),
    email,
    password: newPassword,
  }),
  z.object({ mode: z.literal("forgot"), email }),
  z.object({ mode: z.literal("reset"), password: newPassword }),
]);

type FieldName = "email" | "name" | "password";

const copy: Record<AuthFormProps["mode"], { title: string; description?: string; action: string }> =
  {
    login: { title: "Connexion", action: "Se connecter" },
    signup: { title: "Créer un compte", action: "Créer mon compte" },
    forgot: {
      title: "Mot de passe oublié",
      description: "Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation.",
      action: "Envoyer le lien",
    },
    reset: {
      title: "Réinitialiser le mot de passe",
      description: "Choisissez un nouveau mot de passe d’au moins 8 caractères.",
      action: "Enregistrer le mot de passe",
    },
  };

type AuthFormProps =
  | { mode: "login" | "signup" }
  | { mode: "forgot"; invalidLink?: boolean }
  | { mode: "reset"; token: string };

function AuthField({
  label,
  name,
  error,
  ...props
}: ComponentProps<typeof Input> & {
  label: string;
  name: FieldName;
  error?: string;
}) {
  const id = `auth-${name}`;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        className="h-11 dark:bg-background/65"
        id={id}
        name={name}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  );
}

export function AuthForm(props: AuthFormProps) {
  const { mode } = props;
  const { title, description, action } = copy[mode];
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [error, setError] = useState(
    props.mode === "forgot" && props.invalidLink
      ? `${invalidLinkMessage} Vous pouvez demander un nouveau lien ci-dessous.`
      : "",
  );
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const fields = new FormData(event.currentTarget);
    const parsed = formSchema.safeParse({ ...Object.fromEntries(fields), mode });

    setError("");
    if (!parsed.success) {
      const issues = parsed.error.issues;
      const messageFor = (field: FieldName) =>
        issues.find((issue) => issue.path[0] === field)?.message;
      setFieldErrors({
        name: messageFor("name"),
        email: messageFor("email"),
        password: messageFor("password"),
      });
      return;
    }

    setFieldErrors({});
    setPending(true);

    const data = parsed.data;

    try {
      if (data.mode === "login") {
        const { error } = await authClient.signIn.email({
          email: data.email,
          password: data.password,
          callbackURL: "/personnages",
        });
        if (error) {
          if (error.code === "EMAIL_NOT_VERIFIED") {
            setError(
              "Vérifiez votre adresse e-mail à l’aide du lien reçu avant de vous connecter.",
            );
          } else if (error.code === "INVALID_EMAIL_OR_PASSWORD") {
            setError("Adresse e-mail ou mot de passe incorrect.");
          } else {
            setError("La connexion a échoué. Réessayez dans quelques instants.");
          }
        }
      } else if (data.mode === "signup") {
        const { error } = await authClient.signUp.email({
          name: data.name,
          email: data.email,
          password: data.password,
          callbackURL: "/login",
        });
        if (error) {
          setError("Impossible de créer le compte. Vérifiez vos informations et réessayez.");
        } else {
          setSuccess(
            "Si vous avez reçu un e-mail de vérification, ouvrez son lien pour activer votre compte.",
          );
        }
      } else if (data.mode === "forgot") {
        const { error } = await authClient.requestPasswordReset({
          email: data.email,
          redirectTo: resetPath,
        });
        if (error) {
          setError("Impossible d’envoyer la demande. Réessayez dans quelques instants.");
        } else {
          setSuccess(
            "Si un compte est associé à cette adresse, vous recevrez un lien de réinitialisation.",
          );
        }
      } else if (props.mode === "reset") {
        const { error } = await authClient.resetPassword({
          token: props.token,
          newPassword: data.password,
        });
        if (error) {
          setError(
            error.code === "INVALID_TOKEN"
              ? invalidLinkMessage
              : "Impossible de modifier le mot de passe. Réessayez dans quelques instants.",
          );
        } else {
          setSuccess("Votre mot de passe a été modifié. Vous pouvez vous connecter.");
        }
      }
    } catch {
      setError("Une erreur est survenue. Réessayez dans quelques instants.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="border-t-2 border-primary/70 shadow-2xl ring-primary/20 [--card-spacing:1.5rem] sm:[--card-spacing:2rem]">
      <CardHeader className="gap-3 text-center">
        <h1 className="font-serif text-3xl leading-tight text-balance">{title}</h1>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-5">
        {success ? (
          <p role="status">{success}</p>
        ) : (
          <form method="post" noValidate onSubmit={submit} className="space-y-4">
            <fieldset disabled={pending} className="space-y-5">
              {mode === "signup" && (
                <AuthField name="name" label="Nom" autoComplete="name" error={fieldErrors.name} />
              )}
              {mode !== "reset" && (
                <AuthField
                  name="email"
                  label="Adresse e-mail"
                  type="email"
                  autoComplete={mode === "login" ? "username" : "email"}
                  error={fieldErrors.email}
                />
              )}
              {mode !== "forgot" && (
                <AuthField
                  name="password"
                  label={mode === "reset" ? "Nouveau mot de passe" : "Mot de passe"}
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  error={fieldErrors.password}
                />
              )}
              {error && <FieldError>{error}</FieldError>}
              <Button type="submit" variant="secondary" className="h-11 w-full border-primary/40">
                {pending ? "En cours…" : action}
              </Button>
            </fieldset>
          </form>
        )}
        {mode === "login" ? (
          <div className="space-y-3 border-t border-primary/15 pt-5 text-center text-sm text-muted-foreground">
            <p>
              <Link href={resetPath} className={linkClass}>
                Mot de passe oublié ?
              </Link>
            </p>
            <p>
              Pas encore de compte ?{" "}
              <Link href="/signin" className={linkClass}>
                Créer un compte
              </Link>
            </p>
          </div>
        ) : (
          <div className="space-y-3 border-t border-primary/15 pt-5 text-center text-sm text-muted-foreground">
            {mode === "reset" && !success && (
              <p>
                <Link href={resetPath} className={linkClass}>
                  Demander un nouveau lien
                </Link>
              </p>
            )}
            <p>
              {mode === "signup" && "Déjà un compte ? "}
              <Link href="/login" className={linkClass}>
                {mode === "signup" ? "Se connecter" : "Retour à la connexion"}
              </Link>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
