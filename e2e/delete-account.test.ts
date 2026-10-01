import { expect, type Page, test } from "@playwright/test";
import { count, eq } from "drizzle-orm";

import { GUEST_SIGN_IN_WINDOW_SECONDS } from "@/server/auth/rate-limit";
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
const OTP_COUNTER = `email-otp:${EMAIL}`;

async function rateLimitKeysAbout(email: string): Promise<string[]> {
  const rows = await db.select().from(rateLimit);
  return rows.map((row) => row.key).filter((key) => key.includes(email));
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

  // Saving with a code counted the email against the send limit.
  expect(await rateLimitKeysAbout(EMAIL)).toContain(OTP_COUNTER);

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
  // The sign-in code row names the email in its identifier. The code used above was consumed at
  // sign-in, so this only shows nothing new appeared; a code still pending at the delete stays
  // until it expires (blocked.md 18 e2e · 2026-10-01 08:53).
  const leftovers = await db.select().from(verification);
  expect(leftovers.filter((row) => row.identifier.includes(EMAIL))).toEqual([]);

  // Decision L8: the limiter's email counter stays after the delete and is pruned once it is older
  // than the longest window. Removing it with the account is plan 28's; this passes either way.
  expect((await rateLimitKeysAbout(EMAIL)).filter((key) => key !== OTP_COUNTER)).toEqual([]);
  await db
    .update(rateLimit)
    .set({ lastRequest: Date.now() - (GUEST_SIGN_IN_WINDOW_SECONDS * 1000 + 1000) });
  // Starting signs in a new guest; that key was hit before and has expired, so the limiter prunes.
  await expectFreshStart(page, firstLesson);
  await expect.poll(() => rateLimitKeysAbout(EMAIL)).toEqual([]);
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
