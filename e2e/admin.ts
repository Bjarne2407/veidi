// The admin of the preview: a saved user whose id is in ADMIN_USER_IDS (playwright.config.ts).
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  expect,
} from "@playwright/test";

import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";

import { signInWithCode } from "./accounts";
import { ADMIN_ID } from "./server-log";

export const ADMIN_EMAIL = "admin@example.com";

/** Inserts the admin's user row. Call after the database reset. */
export async function createAdmin(): Promise<void> {
  await db.insert(user).values({
    id: ADMIN_ID,
    name: "E2E admin",
    email: ADMIN_EMAIL,
    emailVerified: true,
  });
}

/**
 * A fresh browser context (no cookies, nothing of the learner's) signed in as the admin through
 * the log-in screen with the mailed code. `options` are the project's (device, base URL). The caller
 * closes it.
 */
export async function adminContext(
  browser: Browser,
  options: BrowserContextOptions,
): Promise<BrowserContext> {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto("/save?mode=login");
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await signInWithCode(page, ADMIN_EMAIL);
  await expect(page).not.toHaveURL(/\/save/);
  return context;
}
