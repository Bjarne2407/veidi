// The preview server's stdout and stderr land here (playwright.config.ts), so
// tests can read what the Worker printed, mail included (src/server/mail.ts).
import { readFileSync } from "node:fs";

export const SERVER_LOG = ".wrangler/e2e-server.log";
export const BUILD_LOG = ".wrangler/e2e-build.log";

// The user the preview treats as admin (ADMIN_USER_IDS, set in playwright.config.ts).
export const ADMIN_ID = "e2e-admin";

// The 6-digit codes mailed to this address so far, oldest first. The log is one file for every
// test and project, and addresses are reused, so callers count the mails before asking for one.
export function mailCodes(to: string): string[] {
  const log = readFileSync(SERVER_LOG, "utf8");
  const mails = log.matchAll(
    /\[mail\] no BREVO_API_KEY, not sent\. to: (\S+)\nsubject: [^\n]*?\b(\d{6})\b/g,
  );
  return [...mails].filter((mail) => mail[1] === to).map((mail) => mail[2] ?? "");
}
