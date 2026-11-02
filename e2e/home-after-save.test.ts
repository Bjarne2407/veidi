// Home after a guest saves with a code: it shows once, for the account, and is not drawn again,
// so a sheet opened on it stays open (plan 71). The saved account has a new user id. Were home
// drawn while the auth client still held the guest's session, the account's session answer
// would swap home for the loading screen and draw it again, closing the sheet.
import type { Page, Request, Route } from "@playwright/test";

import { playLessonOne, saveWithCode } from "./accounts";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";

const EMAIL = "home-after-save@example.com";
const SLOW_SESSION_MS = 1500;
// Longer than the save screen waits for the new session.
const NO_SESSION_MS = 20_000;
// A save waits for a held session answer or the save screen's timer; a loaded machine needs room.
const AFTER_SAVE = { timeout: 10_000 };

// Holds back the account's session answer by `ms`, so a home drawn before it arrives (for the
// guest) would stay up long enough to open the sheet on it. A guest's answer comes at once.
async function holdAccountSession(page: Page, ms: number): Promise<void> {
  await page.route("**/api/auth/get-session*", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes('"isAnonymous":false')) {
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
    await route.fulfill({ response, body });
  });
}

async function saveAsGuest(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await playLessonOne(page);
  await saveWithCode(page, EMAIL);
}

test("home keeps an open sheet after a guest saves with a code", async ({ page }) => {
  await freshDatabase();
  await holdAccountSession(page, SLOW_SESSION_MS);
  await saveAsGuest(page);
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible(AFTER_SAVE);

  await page.getByRole("button", { name: "Report a mistake" }).click();
  const sheet = page.getByRole("dialog", { name: "Report a mistake" });
  await expect(sheet).toBeVisible();
  // Past any late session answer: the sheet is still open.
  await page.waitForTimeout(SLOW_SESSION_MS * 2);
  await expect(sheet).toBeVisible();
});

test("home opens after a save even when the session answer does not come", async ({ page }) => {
  await freshDatabase();
  await holdAccountSession(page, NO_SESSION_MS);
  await saveAsGuest(page);
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible(AFTER_SAVE);
  // The held answers end with the page; their late replies are dropped.
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// Holds the guest's first event upload (the answers of the session, sent a moment after it ends)
// and answers it after the sign-in, sent with the guest's cookie: as a slow guest request would
// be answered once the guest has become an account. The server refuses it for the deleted guest
// and expires the session cookie, which would drop the account's new one. Later uploads (the
// save's own outbox flush) go through.
async function holdGuestUpload(page: Page): Promise<{ held: () => number; aborted: Request[] }> {
  const held: { route: Route; cookie: string }[] = [];
  const aborted: Request[] = [];
  const failed = new Set<Request>();
  let holding = true;
  page.on("requestfailed", (request) => failed.add(request));
  await page.route("**/api/events", async (route) => {
    if (route.request().method() !== "POST" || !holding) {
      await route.fallback();
      return;
    }
    holding = false;
    const cookies = await page.context().cookies();
    held.push({ route, cookie: cookies.map((c) => `${c.name}=${c.value}`).join("; ") });
  });
  page.on("response", async (response) => {
    if (!response.url().includes("/api/auth/sign-in/email-otp")) return;
    for (const { route, cookie } of held) {
      const request = route.request();
      // The page gave up on it before the sign-in: nothing to answer.
      if (failed.has(request)) {
        aborted.push(request);
        continue;
      }
      const answer = await route.fetch({ headers: { ...request.headers(), cookie } });
      await route.fulfill({ response: answer }).catch(() => undefined);
    }
  });
  return { held: () => held.length, aborted };
}

test("a guest upload still open at the save does not sign the new account out", async ({
  page,
}) => {
  await freshDatabase();
  const upload = await holdGuestUpload(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await playLessonOne(page);
  await expect.poll(upload.held).toBe(1);
  await saveWithCode(page, EMAIL);
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  // A reload draws what the cookie holds: the account, not the first visit.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  // The save screen stopped the guest's sync, which aborted the upload before the sign-in.
  expect(upload.aborted).toHaveLength(1);
});
