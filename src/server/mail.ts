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

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const FONT =
  "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function paragraph(text: string, style: string): string {
  return `<p style="margin:0 0 16px 0;font-family:${FONT};${style}">${escapeHtml(text)}</p>`;
}

// The shell of the code mail, a copy of renderHtml in auth/otp-email.ts without
// the code box: change the two together.
function renderHtml(subject: string, text: string, footer?: string): string {
  const body = "font-size:16px;line-height:24px;color:#1C2B4A;";
  const small = "font-size:13px;line-height:20px;color:#616C83;";
  const footerHtml = footer ? paragraph(footer, `${small}margin:24px 0 0 0;`) : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F6F2;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F5F6F2;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
<tr><td style="padding:0 0 24px 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="48" height="4" style="width:48px;height:4px;background-color:#4568CF;border-radius:2px;font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
<tr><td>
${paragraph(text, body)}
${footerHtml}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}

// "October 15, 2026": American English (P14), the day in UTC.
const LONG_DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

// Content of the mail the retention job sends two weeks before it deletes an
// account (plan 25). Plain English, no marketing, no links.
export function retentionWarningMail(
  deletionDate: Date,
  contactEmail?: string,
): { subject: string; text: string; html: string } {
  const subject = "Your Veidi account will be deleted in 2 weeks";
  const body = `You haven't practiced in almost a year, so we'll delete your account and progress on ${LONG_DATE.format(deletionDate)}. To keep it, just log in once before then. Nothing else to do. Head aega!`;
  const footer = contactEmail ? `Veidi · ${contactEmail}` : undefined;
  return {
    subject,
    text: `${(footer ? [body, footer] : [body]).join("\n\n")}\n`,
    html: renderHtml(subject, body, footer),
  };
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
