import { expect, test } from "@playwright/test";

import { freshDatabase } from "./database";

test("the first visit, the session and settings raise no Content Security Policy violation", async ({
  page,
}) => {
  await freshDatabase();

  // Zod probes `new Function("")` once at start-up; a CSP without 'unsafe-eval' reports it. The
  // browsers raise a securitypolicyviolation event for it and print nothing to the console, so
  // the event is the check and the console match a second net.
  const offending: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (/content security policy|unsafe-eval/i.test(text)) {
      offending.push(`console ${message.type()} on ${page.url()}: ${text}`);
    }
  });
  await page.exposeFunction("reportViolation", (report: string) => {
    offending.push(report);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const { violatedDirective, blockedURI, sourceFile, documentURI } = event;
      void (
        window as unknown as { reportViolation: (report: string) => Promise<void> }
      ).reportViolation(
        `violation of ${violatedDirective} by ${blockedURI} (${sourceFile}) on ${documentURI}`,
      );
    });
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tere!" })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("button", { name: "Practice these" })).toBeVisible();

  // A reload opens the session by its address, as a guest who already started.
  await page.goto("/session");
  await expect(page.getByRole("button", { name: "Practice these" })).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByText("Download my data")).toBeVisible();

  // Reports come in as the scripts run: wait for them to settle before reading.
  await page.waitForLoadState("networkidle");
  expect(offending).toEqual([]);
});
