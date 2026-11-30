// Sends mails over SMTP (task 013). Dev: Mailpit (docker-compose.yml, inbox at http://localhost:8025).
// Prod: Resend's SMTP. Changing provider = changing the SMTP_* variables, no code change.
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/env";

let transporter: Transporter | undefined;

// created on the first mail, not at import: `next build` must not need the SMTP variables (same idea as getDb)
function getTransporter() {
  if (!transporter) {
    const { host, port, user, password } = env.smtp;
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // 465 = TLS from the start (Resend); 1025 (Mailpit) / 587 = plain, upgraded if offered
      auth: user ? { user, pass: password } : undefined,
    });
  }
  return transporter;
}

export type Mail = { to: string; subject: string; text: string; html: string };

export async function sendMail(mail: Mail) {
  await getTransporter().sendMail({ from: env.mailFrom, ...mail });
}
