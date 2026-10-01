import { expect, type Page, test } from "@playwright/test";
import { count, eq } from "drizzle-orm";

import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";

import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { answerCard, eventsInOutbox, nextCard } from "./session";

const OFFLINE_ANSWERS = 3;

async function dueReviews(page: Page): Promise<number> {
  const text = await page
    .getByText(/\d+ reviews?/)
    .first()
    .innerText();
  return Number(/(\d+) reviews?/.exec(text)?.[1]);
}

async function answersOnServer(): Promise<number> {
  const [row] = await db.select({ n: count() }).from(event).where(eq(event.kind, "answer"));
  return row?.n ?? 0;
}

test("three answers given offline survive a reload and reach the server once online", async ({
  page,
  context,
  browserName,
}) => {
  await freshDatabase();
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Practice these" }).click();

  // Home, to see what is due before any card is answered.
  await page.goto("/");
  const dueBefore = await dueReviews(page);
  await page.getByRole("button", { name: /^Start/ }).click();

  // One card online: the first answer event reaches the server.
  await answerCard(page, await nextCard(page));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect.poll(answersOnServer).toBe(1);
  // Sync waits a second after the last event: once the outbox is empty, what is left is offline.
  await expect.poll(() => eventsInOutbox(page), { intervals: [250, 500, 1000] }).toBe(0);

  await context.setOffline(true);
  for (let i = 0; i < OFFLINE_ANSWERS; i++) {
    await answerCard(page, await nextCard(page));
    await page.getByRole("button", { name: "Continue" }).click();
  }
  expect(await answersOnServer()).toBe(1);
  // The answers wait in the browser's outbox. Each makes two events, the answer and a time event.
  expect(await eventsInOutbox(page)).toBe(2 * OFFLINE_ANSWERS);

  // Reload with no network: there is no service worker (A11), so the browser cannot load the page.
  // Chromium: net::ERR_INTERNET_DISCONNECTED and its error page. WebKit words the failure by
  // platform (macOS: an internal error, Linux: its own text) and the old page stays, so there
  // only the rejection is asserted. Either way the page did not load from anywhere.
  await expect(page.reload({ timeout: 5000 })).rejects.toThrow(
    browserName === "chromium" ? /ERR_INTERNET_DISCONNECTED/ : /./,
  );
  // The reload makes the page flush on pagehide with a keepalive request. Chromium sends that
  // from outside the page, past Playwright's offline emulation (and past routes), so there the
  // answers may already be on the server; a phone without a network cannot do that. WebKit holds
  // it back, so there the queue alone carries them over the reload.
  if (browserName === "webkit") expect(await answersOnServer()).toBe(1);

  await context.setOffline(false);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  await expect.poll(answersOnServer).toBe(1 + OFFLINE_ANSWERS);
  expect(await dueReviews(page)).toBe(dueBefore - 1 - OFFLINE_ANSWERS);
  await expectNoSeriousViolations(page);
});
