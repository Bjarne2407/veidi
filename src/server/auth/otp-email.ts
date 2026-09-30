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

const FONT =
  "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

function paragraph(text: string, style: string): string {
  return `<p style="margin:0 0 16px 0;font-family:${FONT};${style}">${escapeHtml(text)}</p>`;
}

function renderHtml(subject: string, code: string, lines: string[], footer?: string): string {
  const [intro, , valid, ignore] = lines;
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
${paragraph(intro ?? "", body)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;">
<tr><td align="center" style="background-color:#ECEEE9;border-radius:20px;padding:24px 16px;">
<p style="margin:0 0 8px 0;font-family:${FONT};font-size:14px;line-height:20px;color:#4A5670;">Your code is</p>
<p style="margin:0;font-family:${MONO};font-size:32px;line-height:40px;font-weight:700;letter-spacing:8px;color:#1C2B4A;">${escapeHtml(code)}</p>
</td></tr>
</table>
${paragraph(valid ?? "", body)}
${paragraph(ignore ?? "", `${body}color:#4A5670;`)}
${footerHtml}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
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
  const lines = [intro, `Your code is ${code}`, valid, ignore];
  const subject = `Your Veidi code: ${code}`;
  return {
    subject,
    text: `${(footer ? [...lines, footer] : lines).join("\n\n")}\n`,
    html: renderHtml(subject, code, lines, footer),
  };
}
