import { expect, type Page, test } from "@playwright/test";
import { count } from "drizzle-orm";

import { exportResponseSchema } from "@/contracts/api";
import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";

import { signInWithCode } from "./accounts";
import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { answerCard, nextCard } from "./session";

const EMAIL = "anna@example.com";
const GATE_TITLE = "Save your progress to keep learning";
const MINUTE = 60_000;

// Milliseconds on the device until its next 4 am, when the learner's day rolls over (A15).
async function untilNextFourAm(page: Page): Promise<number> {
  return page.evaluate(() => {
    const now = new Date();
    const next = new Date(now);
    next.setHours(4, 0, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    return next.getTime() - now.getTime();
  });
}

// Events the browser still holds for the server: the outbox of every queue database (src/client/queue.ts).
async function eventsInOutbox(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const queues = (await indexedDB.databases()).filter((entry) =>
      entry.name?.startsWith("veidi-queue-"),
    );
    let waiting = 0;
    for (const { name } of queues) {
      const opened = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name ?? "");
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(new Error(`could not open ${name ?? ""}`));
        };
      });
      waiting += await new Promise<number>((resolve, reject) => {
        const request = opened.transaction("outbox").objectStore("outbox").count();
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(new Error("could not count the outbox"));
        };
      });
      opened.close();
    }
    return waiting;
  });
}

async function eventsOnServer(): Promise<number> {
  const [row] = await db.select({ n: count() }).from(event);
  return row?.n ?? 0;
}

async function expectGate(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: GATE_TITLE })).toBeVisible();
  // What tells the gate from the skippable prompt: no "Not now", a quiet way to log in.
  await expect(page.getByRole("link", { name: "Not now" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "I already have an account" })).toBeVisible();
}

test("a guest may try for a day, then every learning screen is a gate until they sign up", async ({
  page,
}) => {
  await freshDatabase();
  // Time keeps running (the app's sync and animations use timers); only the date moves later.
  await page.clock.install();
  // A run just before the device's 4 am would cross the rollover during day one: go past it first.
  const untilRollover = await untilNextFourAm(page);
  if (untilRollover < 3 * MINUTE) await page.clock.fastForward(untilRollover + MINUTE);

  // Day one: one card, then End session early leads to the skippable save prompt (P5).
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Practice these" }).click();
  await answerCard(page, await nextCard(page));
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByRole("heading", { name: "End the session?" })).toBeVisible();
  await page.getByRole("button", { name: "End session" }).last().click();
  await expect(page.getByRole("heading", { name: "Keep your progress" })).toBeVisible();
  await page.getByRole("link", { name: "Not now" }).click();
  await expect(page.getByRole("button", { name: /^Start/ })).toBeVisible();

  // Events made after the jump would be refused as coming from the future: sync them first.
  // Sync waits a second after the last event, so wait until the outbox is empty, then count.
  await expect.poll(() => eventsInOutbox(page), { intervals: [250, 500, 1000] }).toBe(0);
  expect(await eventsOnServer()).toBeGreaterThan(1);
  const events = await eventsOnServer();

  // A minute before the next 4 am it is still day one; a minute after, it is not.
  await page.clock.fastForward(Math.max(0, (await untilNextFourAm(page)) - MINUTE));
  await page.goto("/");
  await expect(page.getByRole("button", { name: /^Start/ })).toBeVisible();
  await page.clock.fastForward(2 * MINUTE);

  await expectGate(page, "/");
  await expectNoSeriousViolations(page);
  await expectGate(page, "/session");
  await expectGate(page, "/progress");

  // Settings and the legal pages stay open, and the export holds what the guest made.
  await page.goto("/settings");
  await expect(page.getByText("Download my data")).toBeVisible();
  await expectNoSeriousViolations(page);
  // The button asks for the export; what comes back is read with the same cookies, since
  // Playwright's WebKit on Linux raises no download event for the attachment.
  const asked = page.waitForRequest(/\/api\/export$/);
  await page.getByText("Download my data").click();
  await asked;
  const file = await page.request.get("/api/export");
  expect(file.headers()["content-disposition"]).toMatch(/^attachment; filename="veidi-export-/);
  const exported = exportResponseSchema.parse(await file.json());
  expect(exported.user.isGuest).toBe(true);
  expect(exported.events).toHaveLength(events);

  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
  await expectNoSeriousViolations(page);
  await page.goto("/impressum");
  await expect(page.getByRole("heading", { name: "Impressum" })).toBeVisible();
  await expectNoSeriousViolations(page);

  // "I already have an account" opens the real log-in screen.
  await expectGate(page, "/");
  await page.getByRole("button", { name: "I already have an account" }).click();
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Not now" })).toHaveCount(0);
  await expectNoSeriousViolations(page);

  // Signing up from the gate lets the guest back in on day two.
  await signInWithCode(page, EMAIL);
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Start/ })).toBeVisible();
});
