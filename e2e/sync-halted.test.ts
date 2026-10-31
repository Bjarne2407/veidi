import { playLessonOne, saveWithCode } from "./accounts";
import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";
import { answerCard, eventsInOutbox, nextCard } from "./session";

const LINE = "Not saved. Log in again to keep your progress.";

test("an account holder is told when the server stops accepting their progress", async ({
  page,
}) => {
  await freshDatabase();

  // A guest plays lesson 1 and saves with a code, so the learner is a saved account.
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await playLessonOne(page);
  await saveWithCode(page, "anna@example.com");
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: LINE })).toHaveCount(0);

  await page.getByRole("button", { name: /^Review \d+ phrases?$/ }).click();
  await answerCard(page, await nextCard(page));
  await page.getByRole("button", { name: "Continue" }).click();
  // Sync waits a second after the last event: an empty outbox means this answer reached the server.
  await expect.poll(() => eventsInOutbox(page), { intervals: [250, 500, 1000] }).toBe(0);
  await expect(page.getByRole("status").filter({ hasText: LINE })).toHaveCount(0);

  // The server now refuses the session, as it does when the login has ended.
  await page.route("**/api/events", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    return route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "unauthorized" }),
    });
  });
  await answerCard(page, await nextCard(page));
  await page.getByRole("button", { name: "Continue" }).click();

  const line = page.getByRole("status").filter({ hasText: LINE });
  await expect(line).toBeVisible();
  await expect(line.getByRole("link", { name: "Log in" })).toHaveAttribute(
    "href",
    "/save?mode=login",
  );
  await expectNoSeriousViolations(page);

  // Leave the way a learner does, through the app's own navigation: the halted sync engine
  // survives the screen change (plan 67), so home shows the same line without a new request.
  await page.getByRole("button", { name: "End session" }).click();
  await page.getByRole("button", { name: "End session" }).last().click();
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: LINE })).toBeVisible();
});
