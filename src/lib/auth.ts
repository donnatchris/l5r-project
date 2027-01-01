import "dotenv/config";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { after } from "next/server";
import { prisma } from "./prisma";
import { sendEmail } from "./resend";

// Exécute l'envoi après la réponse HTTP afin de ne pas exposer
// l'existence d'un compte à travers le temps d'envoi d'un e-mail.
function queueEmail(options: Parameters<typeof sendEmail>[0]) {
  after(async () => {
    try {
      await sendEmail(options);
    } catch {
      console.error("Auth email sending failed");
    }
  });
}

export const auth = betterAuth({
  appName: process.env.NEXT_PUBLIC_APP_NAME,
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,

  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  user: {
    additionalFields: {
      role: { type: ["USER", "ADMIN"], required: false, defaultValue: "USER", input: false },
    },
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      queueEmail({
        to: user.email,
        subject: "Réinitialisation de votre mot de passe",
        text: "Pour réinitialiser votre mot de passe, ouvrez ce lien : " + url,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    sendVerificationEmail: async ({ user, url }) => {
      queueEmail({
        to: user.email,
        subject: "Vérification de votre adresse e-mail",
        text: "Pour vérifier votre adresse e-mail, ouvrez ce lien : " + url,
      });
    },
  },

  plugins: [nextCookies()],
});
