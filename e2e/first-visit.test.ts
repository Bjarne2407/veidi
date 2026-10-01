import { expect, test } from "@playwright/test";
import { count, eq } from "drizzle-orm";

import { db } from "@/server/db/client";
import { event, user } from "@/server/db/schema";

import { playLessonOne, saveWithCode } from "./accounts";
import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";

const EMAIL = "anna@example.com";

test("a new visitor plays lesson 1, saves with a code and keeps the progress after a reload", async ({
  page,
}) => {
  await freshDatabase();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tere!" })).toBeVisible();
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Start" }).click();

  await playLessonOne(page);
  const { phrases } = await saveWithCode(page, EMAIL);

  // Saved: home, and the guest is now an account that holds the events.
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  await expectNoSeriousViolations(page);
  const [saved] = await db.select().from(user).where(eq(user.email, EMAIL));
  expect(saved?.isAnonymous).toBe(false);
  const [stored] = await db
    .select({ n: count() })
    .from(event)
    .where(eq(event.userId, saved?.id ?? ""));
  expect(stored?.n).toBeGreaterThan(phrases);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  await page.goto("/progress");
  await expect(page.getByText(String(phrases), { exact: true })).toBeVisible();
  await expect(page.getByText("phrases learned")).toBeVisible();
  await expectNoSeriousViolations(page);
});
