import { Resend } from "resend";

const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM;

if (!apiKey || !from) {
  throw new Error("Resend environment variables are missing");
}

export const resend = new Resend(apiKey);

export async function sendEmail(options: { to: string; subject: string; text: string }) {
  const { data, error } = await resend.emails.send({
    from: from!,
    ...options,
  });

  if (error || !data) {
    throw new Error(error?.message ?? "Email sending failed");
  }

  return data;
}
