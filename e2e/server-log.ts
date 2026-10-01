// The preview server's stdout and stderr land here (playwright.config.ts), so
// tests can read what the Worker printed, mail included (src/server/mail.ts).
import { readFileSync } from "node:fs";

export const SERVER_LOG = ".wrangler/e2e-server.log";
export const BUILD_LOG = ".wrangler/e2e-build.log";

// The 6-digit code from the newest mail logged for this address, if any.
export function latestMailCode(to: string): string | undefined {
  const log = readFileSync(SERVER_LOG, "utf8");
  const mails = log.matchAll(
    /\[mail\] no BREVO_API_KEY, not sent\. to: (\S+)\nsubject: [^\n]*?\b(\d{6})\b/g,
  );
  return [...mails].filter((mail) => mail[1] === to).at(-1)?.[2];
}
