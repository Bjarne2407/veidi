import type { BrowserContextOptions, Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { clientEnv } from "@/client/env";
import { db } from "@/server/db/client";
import { report, user } from "@/server/db/schema";

import { adminContext, createAdmin } from "./admin";
import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";
import { answerCard, cardItemId, nextCard, phraseOf, practiseLesson } from "./session";

const NOTE = "the Estonian here is wrong";

// Opens the report sheet that is showing, picks a reason, writes the note and sends it.
async function sendReport(page: Page, label: string): Promise<void> {
  const sheet = page.getByRole("dialog", { name: "Report a mistake" });
  await expect(sheet).toBeVisible();
  await expectNoSeriousViolations(page);
  const send = sheet.getByRole("button", { name: "Send report" });
  await expect(send).toBeDisabled();
  await sheet.getByRole("button", { name: label }).click();
  await expect(sheet.getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "true");
  await sheet.getByLabel("Details").fill(NOTE);
  await send.click();
  await expect(sheet.getByRole("heading", { name: "Report sent" })).toBeVisible();
  await expectNoSeriousViolations(page);
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
}

test("a report sent from an answer sheet is stored with the phrase and shows in the admin inbox", async ({
  page,
  browser,
}) => {
  await freshDatabase();
  await createAdmin();
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await practiseLesson(page);

  // A card with a text prompt; dictation cards have none to look the phrase up by.
  let step = await nextCard(page);
  while (step === "dictation") {
    await answerCard(page, step);
    await page.getByRole("button", { name: "Continue" }).click();
    step = await nextCard(page);
  }
  const itemId = await cardItemId(page, step);
  await answerCard(page, step);

  // The answer sheet has its own flag; the top bar has one too.
  await page
    .getByRole("status", { name: "Feedback" })
    .getByRole("button", { name: "Report a mistake" })
    .click();
  await sendReport(page, "Translation is wrong");

  const rows = await db.select().from(report);
  expect(rows).toHaveLength(1);
  const [stored] = rows;
  const [guest] = await db
    .select()
    .from(user)
    .where(eq(user.id, stored?.userId ?? ""));
  expect(guest?.isAnonymous).toBe(true);
  expect(stored).toMatchObject({
    itemId,
    category: "translation",
    note: NOTE,
    resolvedAt: null,
    context: { itemId, path: "/session", appVersion: clientEnv.NEXT_PUBLIC_COMMIT },
  });
  expect(stored?.context.mode).toBe(step === "typing" ? "produce" : step);

  // The learner is not an admin: the inbox does not reveal itself to them.
  const refused = await page.goto("/admin/reports");
  expect(refused?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Seda lehte pole" })).toBeVisible();
  await expectNoSeriousViolations(page);

  // The admin, in their own browser, finds the report with its note and the phrase.
  const phrase = phraseOf(itemId);
  const adminSide = await adminContext(browser, test.info().project.use as BrowserContextOptions);
  try {
    const inbox = await adminSide.newPage();
    await inbox.goto("/admin/reports");
    await expect(inbox.getByRole("heading", { name: "Reports" })).toBeVisible();
    // The group is drawn twice (phone and desktop layout); only one is visible.
    const group = inbox.locator("section:visible", { hasText: NOTE });
    await expect(group).toContainText(NOTE);
    await expect(group).toContainText(phrase);
    await expect(group).toContainText("Translation is wrong");
    await expectNoSeriousViolations(inbox);
    await group.getByRole("button", { name: "Mark resolved" }).click();
    await expect(inbox.getByText("No open reports.")).toBeVisible();
    await expectNoSeriousViolations(inbox);
  } finally {
    await adminSide.close();
  }
});

test("the Report a mistake link on home stores a report with no phrase", async ({ page }) => {
  await freshDatabase();
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await practiseLesson(page);
  await page.goto("/");

  await page.getByRole("button", { name: "Report a mistake" }).click();
  await sendReport(page, "App bug");

  const rows = await db.select().from(report);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ itemId: null, category: "bug", note: NOTE });
  expect(rows[0]?.context.path).toBe("/");
});
