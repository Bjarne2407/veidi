// Shared steps of e2e/client-cleanup.test.ts: sign in, the outbox count, the settings key.
import { expect, type Page } from "@playwright/test";

import { openLogIn, signInWithCode } from "./accounts";
import { expectNoSeriousViolations } from "./axe";
import { answerCard, nextCard } from "./session";

export const EMAIL = "anna@example.com";
export const OTHER_EMAIL = "mari@example.com";
const SETTINGS_KEY = "veidi.device-settings.v1";
export const OFFLINE = "Logging out needs a connection. Try again when you're online.";
export const UNSENT_ONE = "1 answer isn't saved yet. If you log out now, it will be lost.";

interface Count {
  answers: number;
  total: number;
}
type Failure = "503" | "abort";

// Back at the first visit, and a stranger as far as the server can tell (as delete-account.test.ts).
export async function expectFirstVisit(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Tere!" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
  await expectNoSeriousViolations(page);
  expect((await page.request.get("/api/settings")).status()).toBe(401);
  expect((await page.request.get("/api/export")).status()).toBe(401);
}

// The signed-out start page: the first visit, with no session behind it.
export async function expectSignedOutStart(page: Page): Promise<void> {
  await expectFirstVisit(page);
  expect(await sessionEmail(page.request)).toBeNull();
}

export async function sessionEmail(request: Page["request"]): Promise<string | null> {
  const res = await request.get("/api/auth/get-session");
  const body: unknown = await res.json();
  if (typeof body !== "object" || body === null || !("user" in body)) return null;
  const user = body.user;
  return typeof user === "object" && user !== null && "email" in user ? String(user.email) : null;
}

async function sessionUserId(page: Page): Promise<string> {
  const id = await page.evaluate(async () => {
    const res = await fetch("/api/auth/get-session");
    const body: unknown = await res.json();
    if (typeof body !== "object" || body === null || !("user" in body)) return "";
    const user = body.user;
    if (typeof user !== "object" || user === null || !("id" in user)) return "";
    return typeof user.id === "string" ? user.id : "";
  });
  expect(id).not.toBe("");
  return id;
}

// Logs in with a code (an unknown email makes the account) and returns the user id.
export async function signIn(page: Page, email: string): Promise<string> {
  await openLogIn(page);
  await signInWithCode(page, email);
  await expect.poll(() => sessionEmail(page.request)).toBe(email);
  return sessionUserId(page);
}

/**
 * The rows of `veidi-queue-<userId>`, opened by name (never `indexedDB.databases()`, which
 * WebKit lacks in places). A database without an outbox store is one this open created: it is
 * deleted again and counts as 0.
 */
export async function count(page: Page, userId: string): Promise<Count> {
  return page.evaluate(async (id) => {
    const name = `veidi-queue-${id}`;
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(new Error(`could not open ${name}`));
      };
    });
    if (!db.objectStoreNames.contains("outbox")) {
      db.close();
      await new Promise<void>((resolve) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => {
          resolve();
        };
        request.onerror = () => {
          resolve();
        };
      });
      return { answers: 0, total: 0 };
    }
    const rows = await new Promise<{ kind: string }[]>((resolve, reject) => {
      const request = db.transaction("outbox").objectStore("outbox").getAll();
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(new Error("could not read the outbox"));
      };
    });
    db.close();
    return { answers: rows.filter((row) => row.kind === "answer").length, total: rows.length };
  }, userId);
}

async function waitForAnswers(page: Page, userId: string, answers: number): Promise<void> {
  await expect.poll(async () => (await count(page, userId)).answers).toBe(answers);
}

// The server answers 503 (so it is reachable) or the request never gets there.
export async function failEvents(page: Page, how: Failure): Promise<void> {
  await page.route("**/api/events", (route) =>
    how === "503" ? route.fulfill({ status: 503, body: "" }) : route.abort(),
  );
}

// From the home page: the first card of a new learner, answered once and left unsent.
export async function answerOneCard(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: /^Start/ }).click();
  await page.getByRole("button", { name: "Practice these" }).click();
  await answerCard(page, await nextCard(page));
}

// A signed-in learner with one answer the server never got.
export async function withUnsentAnswer(page: Page, email: string, how: Failure): Promise<string> {
  const userId = await signIn(page, email);
  await failEvents(page, how);
  await answerOneCard(page);
  await waitForAnswers(page, userId, 1);
  return userId;
}

export async function openSettings(page: Page): Promise<void> {
  await page.goto("/settings");
  await expect(page.getByText("Log out", { exact: true })).toBeVisible();
}

export async function chooseDark(page: Page): Promise<void> {
  await page
    .getByRole("radiogroup", { name: "Theme" })
    .getByRole("radio", { name: "Dark" })
    .click();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY))
    .not.toBeNull();
}

export const settingsKey = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY);

export const logOutRow = (page: Page) => page.getByText("Log out", { exact: true });
export const logOutDialog = (page: Page) => page.getByRole("dialog", { name: "Log out?" });

// Clicks and waits for the full reload the success path ends with; the wait starts first.
export async function clickAndReload(page: Page, click: () => Promise<void>): Promise<void> {
  await Promise.all([page.waitForEvent("load"), click()]);
}

export function countRequests(page: Page, method: string, path: string): () => number {
  let seen = 0;
  page.on("request", (request) => {
    if (request.method() === method && new URL(request.url()).pathname === path) seen++;
  });
  return () => seen;
}
