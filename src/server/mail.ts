// The only way server code sends mail. Brevo's transactional HTTP API over
// fetch (no SMTP, no SDK). Without BREVO_API_KEY the mail is logged instead,
// which is how local dev and tests see one-time codes.
import { env } from "@/server/env";

export interface MailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

// "Veidi <hello@veidi.app>" or a bare address.
function parseSender(from: string): { name?: string; email: string } {
  const match = /^(.*)<([^<>]+)>\s*$/.exec(from);
  if (!match) return { email: from.trim() };
  const name = match[1]?.trim().replace(/^"|"$/g, "");
  const email = match[2]?.trim() ?? from.trim();
  return name ? { name, email } : { email };
}

export async function sendMail({ to, subject, text, html }: MailInput): Promise<void> {
  if (env.BREVO_API_KEY === undefined) {
    console.info(`[mail] no BREVO_API_KEY, not sent. to: ${to}\nsubject: ${subject}\n${text}`);
    return;
  }
  const response = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: parseSender(env.MAIL_FROM),
      // Opens and clicks are counted anonymously, in aggregate only, never
      // tied to the person (A6).
      to: [{ email: to, contactPixelTrackingConsent: false }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });
  if (!response.ok) {
    throw new Error(`Brevo rejected the mail: HTTP ${response.status}`);
  }
}
