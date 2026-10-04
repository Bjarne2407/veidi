import type { BrowserContextOptions, Page } from "@playwright/test";
import { count, eq } from "drizzle-orm";

import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { invite, user, verification } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { openLogIn } from "./accounts";
import { adminContext, createAdmin } from "./admin";
import { expectNoSeriousViolations } from "./axe";
import { expect, test } from "./fixtures";
import { mailCodes } from "./server-log";
import { lessonIntro } from "./session";

const CODE = "e2e-friend";

async function userCount(): Promise<number> {
  const [row] = await db.select({ n: count() }).from(user);
  return row?.n ?? 0;
}

async function start(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { name: "Tere!" })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
}

// The database starts invite-only: resetDatabase leaves app_settings empty.
test.beforeEach(async () => {
  await resetDatabase();
});

test("a visitor without an invite link ends on the closed page and no account is made", async ({
  page,
}) => {
  await page.goto("/");
  await start(page);

  // The gate bites on the guest sign-in behind Start, not on page load.
  await expect(page).toHaveURL(/\/closed$/);
  await expect(page.getByRole("heading", { name: "This is a closed beta" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
  await expectNoSeriousViolations(page);
  expect(await userCount()).toBe(0);
});

test("a visitor with an invite link gets in and the invite is used up", async ({ page }) => {
  await db.insert(invite).values({ code: CODE, label: "e2e", maxUses: 1 });

  await page.goto(`/invite/${CODE}`);
  await expect(page).toHaveURL(/\/$/);
  await start(page);

  await expect(page).toHaveURL(/\/session\?kind=lesson$/);
  await expect(lessonIntro(page)).toBeVisible();
  await expectNoSeriousViolations(page);

  const [guest] = await db.select().from(user);
  expect(guest?.isAnonymous).toBe(true);
  expect(guest?.inviteCode).toBe(CODE);
  const [used] = await db.select().from(invite).where(eq(invite.code, CODE));
  expect(used?.uses).toBe(1);
});

test("an unknown invite link does not let a visitor in", async ({ page }) => {
  await page.goto("/invite/not-a-real-code");
  await start(page);

  await expect(page).toHaveURL(/\/closed$/);
  expect(await userCount()).toBe(0);
});

test("a new visitor without a link gets in once signup is public", async ({ page }) => {
  await setSignupMode("public");

  await page.goto("/");
  await start(page);

  await expect(page).toHaveURL(/\/session\?kind=lesson$/);
  await expect(lessonIntro(page)).toBeVisible();
  const [guest] = await db.select().from(user);
  expect(guest?.isAnonymous).toBe(true);
  expect(guest?.inviteCode).toBeNull();
});

test("a new visitor gets in once the admin switches signup to public", async ({
  page,
  browser,
}) => {
  await createAdmin();
  const adminSide = await adminContext(browser, test.info().project.use as BrowserContextOptions);
  try {
    const panel = await adminSide.newPage();
    await panel.goto("/admin");
    await expect(panel.getByText("Invite only", { exact: true })).toBeVisible();
    await expectNoSeriousViolations(panel);
    const toggle = panel.getByRole("switch", { name: "Anyone can sign up" });
    await toggle.click();
    // Check the open dialog once its opening transition is over, not mid-fade.
    const confirm = panel.getByRole("dialog", { name: "Let anyone sign up?" });
    await expect(confirm).toBeVisible();
    await confirm.evaluate((el) =>
      Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
    );
    await expectNoSeriousViolations(panel);
    await panel.getByRole("button", { name: "Turn on" }).click();
    await expect(panel.getByText("Public", { exact: true })).toBeVisible();
    await expect(toggle).toBeChecked();
    // The page is read again from the server: the mode is stored, not only shown.
    await panel.reload();
    await expect(toggle).toBeChecked();
  } finally {
    await adminSide.close();
  }

  await page.goto("/");
  await start(page);
  await expect(page).toHaveURL(/\/session\?kind=lesson$/);
  await expect(lessonIntro(page)).toBeVisible();
});

test("an unknown email on the log-in screen reaches the code screen and is mailed no code", async ({
  page,
}) => {
  const email = "nobody@example.com";
  const mailsBefore = mailCodes(email).length;
  await openLogIn(page);

  // Answered as if sent: while invite-only a code is mailed only where the sign-in can succeed.
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  await expectNoSeriousViolations(page);

  // No code was stored, so there is none to mail, and none was.
  expect(await db.select().from(verification)).toEqual([]);
  expect(mailCodes(email)).toHaveLength(mailsBefore);
  expect(await userCount()).toBe(0);
});
