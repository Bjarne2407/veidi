import type { BrowserContext, Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { addressKeys } from "@/server/auth/rate-limit";
import { db } from "@/server/db/client";
import { rateLimit } from "@/server/db/schema";

import { expectNoSeriousViolations } from "./axe";
import {
  answerOneCard,
  chooseDark,
  clickAndReload,
  count,
  countRequests,
  EMAIL,
  expectFirstVisit,
  expectSignedOutStart,
  failEvents,
  logOutDialog,
  logOutRow,
  OFFLINE,
  openSettings,
  OTHER_EMAIL,
  sessionEmail,
  settingsKey,
  signIn,
  UNSENT_ONE,
  withUnsentAnswer,
} from "./client-cleanup";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";

test.beforeEach(async () => {
  await freshDatabase();
});

test("logging out removes the device settings and lands on the start page", async ({ page }) => {
  await signIn(page, EMAIL);
  await openSettings(page);
  await chooseDark(page);
  expect(await settingsKey(page)).not.toBeNull();

  await clickAndReload(page, () => logOutRow(page).click());
  await expectSignedOutStart(page);
  expect(await settingsKey(page)).toBeNull();
});

test("logging out with an unsent answer asks first, Stay keeps it and Log out anyway drops it", async ({
  page,
}) => {
  const userId = await withUnsentAnswer(page, EMAIL, "503");
  await openSettings(page);

  await logOutRow(page).click();
  await expect(logOutDialog(page)).toContainText(UNSENT_ONE);
  await logOutDialog(page).getByRole("button", { name: "Stay" }).click();
  await expect(logOutDialog(page)).toBeHidden();
  expect((await count(page, userId)).total).toBeGreaterThan(0);
  expect(await sessionEmail(page.request)).toBe(EMAIL);

  await logOutRow(page).click();
  const anyway = logOutDialog(page).getByRole("button", { name: "Log out anyway" });
  await clickAndReload(page, () => anyway.click());
  await expectSignedOutStart(page);
  expect((await count(page, userId)).total).toBe(0);
});

test("deleting the account removes the device settings and the outbox", async ({ page }) => {
  const userId = await withUnsentAnswer(page, EMAIL, "503");
  await openSettings(page);
  await chooseDark(page);

  await page.getByText("Delete my account").click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await expect(dialog).toBeVisible();
  await clickAndReload(page, () =>
    dialog.getByRole("button", { name: "Delete my account" }).click(),
  );
  await expectFirstVisit(page);
  expect(await settingsKey(page)).toBeNull();
  expect((await count(page, userId)).total).toBe(0);
});

test("a delete that gets no answer and a session check with an empty 200 keeps the user and the data", async ({
  page,
}) => {
  const userId = await withUnsentAnswer(page, EMAIL, "503");
  await openSettings(page);
  await chooseDark(page);
  await page.getByText("Delete my account").click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await expect(dialog).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { stillHere: boolean }).stillHere = true;
  });

  // The pre-check reaches the server; the probe after the lost DELETE gets an empty 200.
  let sessionCalls = 0;
  await page.route("**/api/account", (route) => route.abort());
  await page.route("**/api/auth/get-session", (route) =>
    ++sessionCalls === 1 ? route.continue() : route.fulfill({ status: 200, body: "" }),
  );
  await dialog.getByRole("button", { name: "Delete my account" }).click();

  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog).toBeVisible();
  expect(sessionCalls).toBe(2);
  expect(await page.evaluate(() => "stillHere" in window)).toBe(true);
  await expect(page.getByRole("heading", { name: "Tere!" })).toBeHidden();
  expect(await settingsKey(page)).not.toBeNull();
  expect((await count(page, userId)).answers).toBe(1);
  expect(await sessionEmail(page.request)).toBe(EMAIL);
});

test("a stale tab deleting the account of a user who is no longer signed in sends nothing", async ({
  page,
  context,
  baseURL,
}) => {
  const first = await withUnsentAnswer(page, EMAIL, "503");
  await openSettings(page);
  await expect(page.getByText(EMAIL)).toBeVisible();
  const deletes = countRequests(page, "DELETE", "/api/account");

  // The cookie moves on to another user without this page knowing.
  const out = await context.request.post("/api/auth/sign-out", {
    headers: { origin: baseURL ?? "" },
    data: {},
  });
  expect(out.status()).toBe(200);
  const other = await context.newPage();
  await signIn(other, OTHER_EMAIL);
  await expect(page.getByText(EMAIL)).toBeVisible();

  await page.getByText("Delete my account").click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await clickAndReload(page, () =>
    dialog.getByRole("button", { name: "Delete my account" }).click(),
  );
  expect(deletes()).toBe(0);
  await expect.poll(() => sessionEmail(context.request)).toBe(OTHER_EMAIL);
  expect(await sessionEmail(page.request)).toBe(OTHER_EMAIL);
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tere!" })).toBeHidden();
  expect((await count(page, first)).answers).toBe(1);
});

test("a second tab on the same user never wedges the queue after a log out", async ({
  page,
  context,
}) => {
  await signIn(page, EMAIL);
  const tabB = await context.newPage();
  await tabB.goto("/");
  await tabB.waitForLoadState("networkidle");

  // Nothing unsent, so no dialog: sign out, clear and delete the database while B is open.
  await openSettings(page);
  await clickAndReload(page, () => logOutRow(page).click());
  await expectSignedOutStart(page);

  // A second code for one address within 60 s is refused, so the wait is ended in the database.
  await db.delete(rateLimit).where(eq(rateLimit.key, (await addressKeys(EMAIL)).minute));
  const userId = await signIn(page, EMAIL);
  await failEvents(page, "503");
  await answerOneCard(page);
  await expect.poll(async () => (await count(page, userId)).answers, { timeout: 10_000 }).toBe(1);
});

function logOutButton(page: Page) {
  return page.getByRole("button", { name: "Log out", exact: true });
}

async function scrollToTop(page: Page) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

// Nothing (the old bottom bar, say) sits on top of the row: the point at its centre is the button.
async function expectRowUncovered(page: Page) {
  const uncovered = await logOutButton(page).evaluate((button) => {
    const rect = button.getBoundingClientRect();
    const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return top !== null && button.contains(top);
  });
  expect(uncovered).toBe(true);
}

// The message is in the Account panel: below the Log out row and above the "Your data" heading.
async function expectLineUnderRow(page: Page) {
  const button = await logOutButton(page).boundingBox();
  const line = await page.getByText(OFFLINE).boundingBox();
  const heading = await page.getByRole("heading", { name: "Your data" }).boundingBox();
  expect(button && line && heading).toBeTruthy();
  expect(line!.y).toBeGreaterThanOrEqual(button!.y + button!.height);
  expect(line!.y + line!.height).toBeLessThanOrEqual(heading!.y);
}

// The line's scroll margin: after the scroll, 16 px of the page show under it (the panel's end).
async function expectSpaceUnderLine(page: Page) {
  const line = await page.getByText(OFFLINE).boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  expect(line).not.toBeNull();
  expect(line!.y + line!.height).toBeLessThanOrEqual(height - 16);
}

test("with the server unreachable log out says so and clears nothing", async ({ page }) => {
  const userId = await withUnsentAnswer(page, EMAIL, "abort");
  await openSettings(page);
  await chooseDark(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await scrollToTop(page);
  const signOuts = countRequests(page, "POST", "/api/auth/sign-out");

  // The row is fully in view before the tap, so the click itself scrolls nothing.
  await expect(logOutButton(page)).toBeInViewport({ ratio: 1 });
  await page.route("**/api/auth/get-session", (route) => route.abort());
  await logOutRow(page).click();
  await expect(page.getByText(OFFLINE)).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(OFFLINE)).toHaveAttribute("role", "alert");
  await expect(logOutButton(page)).toBeInViewport({ ratio: 1 });
  await expectRowUncovered(page);
  await expectLineUnderRow(page);
  await expectSpaceUnderLine(page);
  await expectNoSeriousViolations(page);
  await expect(logOutDialog(page)).toHaveCount(0);
  expect(signOuts()).toBe(0);
  expect(await settingsKey(page)).not.toBeNull();
  expect((await count(page, userId)).answers).toBe(1);
  expect(await sessionEmail(page.request)).toBe(EMAIL);
});

test("with only the events blocked log out asks, and Stay clears nothing", async ({ page }) => {
  const userId = await withUnsentAnswer(page, EMAIL, "abort");
  await openSettings(page);
  await chooseDark(page);

  await logOutRow(page).click();
  await expect(logOutDialog(page)).toContainText(UNSENT_ONE);
  await logOutDialog(page).getByRole("button", { name: "Stay" }).click();
  await expect(logOutDialog(page)).toBeHidden();
  expect(await settingsKey(page)).not.toBeNull();
  expect((await count(page, userId)).answers).toBe(1);
  expect(await sessionEmail(page.request)).toBe(EMAIL);
});

interface SignOutFailure {
  name: string;
  apply: (page: Page) => Promise<unknown>;
}

const SIGN_OUT_FAILURES: SignOutFailure[] = [
  {
    name: "sign-out answers 500",
    apply: (page) =>
      page.route("**/api/auth/sign-out", (route) => route.fulfill({ status: 500, body: "" })),
  },
  {
    name: "sign-out is aborted",
    apply: (page) => page.route("**/api/auth/sign-out", (route) => route.abort()),
  },
  {
    // The real Better Auth client: an empty 200 must not read as "signed out after all".
    name: "sign-out answers 500 and the session check answers an empty 200",
    apply: async (page) => {
      await page.route("**/api/auth/sign-out", (route) => route.fulfill({ status: 500, body: "" }));
      await page.route("**/api/auth/get-session", (route) =>
        route.fulfill({ status: 200, body: "" }),
      );
    },
  },
];

async function expectSignedInStill(page: Page, context: BrowserContext, userId: string) {
  expect(await settingsKey(page)).not.toBeNull();
  expect((await count(page, userId)).answers).toBe(1);
  expect(await sessionEmail(context.request)).toBe(EMAIL);
  expect(await sessionEmail(page.request)).toBe(EMAIL);
}

test("a failed sign-out says so and keeps the user, the settings and the answer", async ({
  page,
  context,
}) => {
  const userId = await withUnsentAnswer(page, EMAIL, "503");
  await openSettings(page);
  await chooseDark(page);
  await page.setViewportSize({ width: 375, height: 812 });

  for (const failure of SIGN_OUT_FAILURES) {
    await test.step(failure.name, async () => {
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await failEvents(page, "503");
      await failure.apply(page);

      await scrollToTop(page);
      await expect(logOutButton(page)).toBeInViewport({ ratio: 1 });
      await logOutRow(page).click();
      await expect(logOutDialog(page)).toContainText(UNSENT_ONE);
      await expect(page.getByText(OFFLINE)).toBeHidden();
      await logOutDialog(page).getByRole("button", { name: "Log out anyway" }).click();
      await expect(logOutDialog(page)).toBeHidden();
      await expect(page.getByText(OFFLINE)).toBeVisible();
      await expect(page.getByText(OFFLINE)).toBeInViewport({ ratio: 1 });
      await expectSignedInStill(page, context, userId);
    });
  }
});
