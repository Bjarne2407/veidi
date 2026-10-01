import { expect, type Page, test } from "@playwright/test";
import { count, eq } from "drizzle-orm";

import { addressKeys } from "@/server/auth/rate-limit";
import { db } from "@/server/db/client";
import {
  account,
  event,
  rateLimit,
  report,
  session,
  user,
  userSettings,
  verification,
} from "@/server/db/schema";

import { playLessonOne, saveWithCode } from "./accounts";
import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { answerCard, nextCard } from "./session";

const EMAIL = "anna@example.com";
const PENDING_CODE = `sign-in-otp-${EMAIL}`;

// The send counters of an address: `addr-min:`, `addr-hour:` and `addr-day:` plus a hash of it.
async function otpCounters(email: string): Promise<string[]> {
  return Object.values(await addressKeys(email)).sort();
}

async function rateLimitKeysAbout(email: string): Promise<string[]> {
  const counters = await otpCounters(email);
  const rows = await db.select().from(rateLimit);
  return rows
    .map((row) => row.key)
    .filter((key) => counters.includes(key))
    .sort();
}

async function codeIdentifiersAbout(email: string): Promise<string[]> {
  const rows = await db.select().from(verification);
  return rows.map((row) => row.identifier).filter((identifier) => identifier.includes(email));
}

// Asks for a sign-in code from the page, as the log-in form does, and leaves it unused.
async function requestCode(page: Page, email: string): Promise<void> {
  const status = await page.evaluate(async (to) => {
    const res = await fetch("/api/auth/email-otp/send-verification-otp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: to, type: "sign-in" }),
    });
    return res.status;
  }, email);
  expect(status).toBe(200);
}

// What the database holds about one person, table by table.
async function rowsOf(userId: string): Promise<Record<string, number>> {
  const of = async (table: typeof session | typeof account | typeof event | typeof report) => {
    const [row] = await db.select({ n: count() }).from(table).where(eq(table.userId, userId));
    return row?.n ?? 0;
  };
  const [users] = await db.select({ n: count() }).from(user).where(eq(user.id, userId));
  const [settings] = await db
    .select({ n: count() })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return {
    user: users?.n ?? 0,
    session: await of(session),
    account: await of(account),
    event: await of(event),
    report: await of(report),
    user_settings: settings?.n ?? 0,
  };
}

async function onlyUserId(): Promise<string> {
  const rows = await db.select({ id: user.id }).from(user);
  expect(rows).toHaveLength(1);
  return rows[0]?.id ?? "";
}

// Settings, "Delete my account", and the confirmation.
async function deleteFromSettings(page: Page): Promise<void> {
  await page.goto("/settings");
  await page.getByText("Delete my account").click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await expect(dialog).toBeVisible();
  await expectNoSeriousViolations(page);
  await dialog.getByRole("button", { name: "Delete my account" }).click();
}

// Back at the first visit, and a stranger as far as the server can tell.
async function expectFirstVisit(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Tere!" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
  await expectNoSeriousViolations(page);
  expect((await page.request.get("/api/settings")).status()).toBe(401);
  expect((await page.request.get("/api/export")).status()).toBe(401);
}

// The first session opens on the first lesson's intro; its title tells it from a later lesson's.
async function startFirstLesson(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("button", { name: "Practice these" })).toBeVisible();
  return page.getByRole("heading", { level: 1 }).innerText();
}

// Starting again is a new guest at lesson 1's intro: nothing of the old progress is left on the device.
async function expectFreshStart(page: Page, firstLesson: string): Promise<void> {
  expect(await startFirstLesson(page)).toBe(firstLesson);
}

test("deleting a saved account removes every row about it and returns to the first visit", async ({
  page,
}) => {
  await freshDatabase();
  await page.goto("/");
  const firstLesson = await startFirstLesson(page);
  await playLessonOne(page);
  await saveWithCode(page, EMAIL);
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();

  // A report and a settings row, so those tables hold something too.
  await page.getByRole("button", { name: "Report a mistake" }).click();
  const sheet = page.getByRole("dialog", { name: "Report a mistake" });
  await sheet.getByRole("button", { name: "App bug" }).click();
  await sheet.getByRole("button", { name: "Send report" }).click();
  await expect(sheet.getByRole("heading", { name: "Report sent" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  const put = await page.request.put("/api/settings", { data: { minutes: 10, retention: 0.9 } });
  expect(put.ok()).toBe(true);

  const id = await onlyUserId();
  // Email-code sign-in makes no `account` row; add one so the cascade has something to remove.
  await db
    .insert(account)
    .values({ id: "e2e-account", accountId: EMAIL, providerId: "e2e", userId: id });
  const before = await rowsOf(id);
  for (const [table, rows] of Object.entries(before)) {
    expect(rows, `${table} rows before the delete`).toBeGreaterThan(0);
  }

  // Saving with a code counted the email against the send limit, and a second code is still
  // pending at the delete. Neither table has a foreign key to the user.
  // The app refuses a second code within 60 s, so that wait is ended in the database first.
  await db.delete(rateLimit).where(eq(rateLimit.key, (await addressKeys(EMAIL)).minute));
  await requestCode(page, EMAIL);
  expect(await rateLimitKeysAbout(EMAIL)).toEqual(await otpCounters(EMAIL));
  expect(await codeIdentifiersAbout(EMAIL)).toEqual([PENDING_CODE]);

  await deleteFromSettings(page);
  await expectFirstVisit(page);

  // Reports go with the account (cascade), they are not kept anonymised.
  expect(await rowsOf(id)).toEqual({
    user: 0,
    session: 0,
    account: 0,
    event: 0,
    report: 0,
    user_settings: 0,
  });
  expect(await db.select().from(user)).toHaveLength(0);
  // The send counter and the pending code name the email, so they go with the account (L4).
  expect({
    rate_limit: await rateLimitKeysAbout(EMAIL),
    verification: await codeIdentifiersAbout(EMAIL),
  }).toEqual({ rate_limit: [], verification: [] });
  // This run's only address is EMAIL, so no per-address counter is left at all.
  const counters = await db.select({ key: rateLimit.key }).from(rateLimit);
  expect(counters.map((row) => row.key).filter((key) => key.startsWith("addr-"))).toEqual([]);

  await expectFreshStart(page, firstLesson);
});

test("a guest can delete their data too", async ({ page }) => {
  await freshDatabase();
  await page.goto("/");
  const firstLesson = await startFirstLesson(page);
  await page.getByRole("button", { name: "Practice these" }).click();
  await answerCard(page, await nextCard(page));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect.poll(async () => (await rowsOf(await onlyUserId())).event).toBeGreaterThan(0);

  const id = await onlyUserId();
  await deleteFromSettings(page);
  await expectFirstVisit(page);

  expect(await rowsOf(id)).toMatchObject({ user: 0, session: 0, event: 0 });
  await expectFreshStart(page, firstLesson);
});
