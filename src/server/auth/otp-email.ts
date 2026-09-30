// Content of the one-time code email. Plain English, no marketing.
export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 10 * 60;
export const OTP_ALLOWED_ATTEMPTS = 3;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function otpEmail(
  code: string,
  contactEmail?: string,
): { subject: string; text: string; html: string } {
  const minutes = OTP_TTL_SECONDS / 60;
  const intro = "Someone asked to sign in to Veidi (veidi.app) with this email address.";
  const valid = `It is valid for ${minutes} minutes.`;
  const ignore =
    "If this wasn't you, you can ignore this email. Nothing happens unless the code is entered.";
  const footer = contactEmail ? `Veidi · ${contactEmail}` : undefined;
  const paragraphs = [intro, `Your code is ${code}`, valid, ignore];
  const htmlParagraphs = [
    intro,
    `Your code is <strong>${code}</strong>`,
    valid,
    escapeHtml(ignore),
  ];
  if (footer) {
    paragraphs.push(footer);
    htmlParagraphs.push(escapeHtml(footer));
  }
  return {
    subject: `Your Veidi code: ${code}`,
    text: `${paragraphs.join("\n\n")}\n`,
    html: htmlParagraphs.map((p) => `<p>${p}</p>`).join(""),
  };
}
