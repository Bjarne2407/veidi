import { type BrowserContextOptions, expect, type Page, test } from "@playwright/test";

import { enterMailedCode, playLessonOne, saveWithCode } from "./accounts";
import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { currentStep } from "./session";

const EMAIL = "anna@example.com";

// What a screen shows once it has loaded, for comparing devices.
async function screenText(page: Page, path: string, ready: string): Promise<string> {
  await page.goto(path);
  await expect(page.getByText(ready).first()).toBeVisible();
  await expectNoSeriousViolations(page);
  return page.locator("main").innerText();
}

// Starts a session from home and returns what its first screen says, once it has loaded.
async function firstScreenOfSession(page: Page): Promise<string> {
  await page.goto("/");
  await page.getByRole("button", { name: /^Start/ }).click();
  const step = await currentStep(page);
  await expectNoSeriousViolations(page);
  return `${step}\n${await page.locator("main").innerText()}`;
}

test("a learner logs in with a code on a second device and sees the same progress", async ({
  page,
  browser,
}) => {
  await freshDatabase();

  // First device: a guest plays lesson 1 and saves.
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await playLessonOne(page);
  const { phrases, code: firstCode } = await saveWithCode(page, EMAIL);
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  const homeOne = await screenText(page, "/", "Tere tagasi!");
  const progressOne = await screenText(page, "/progress", "phrases learned");
  expect(progressOne).toContain(`${String(phrases)}\nphrases learned`);
  const sessionOne = await firstScreenOfSession(page);

  // Second device: a fresh context, no cookies, no local progress.
  const second = await browser.newContext(test.info().project.use as BrowserContextOptions);
  try {
    const other = await second.newPage();
    await other.goto("/");
    await expect(other.getByRole("heading", { name: "Tere!" })).toBeVisible();
    await other.getByRole("button", { name: "I already have progress" }).click();

    await expect(other.getByRole("heading", { name: "Log in" })).toBeVisible();
    await expect(other.getByRole("button", { name: "Not now" })).toHaveCount(0);
    await expectNoSeriousViolations(other);
    await other.getByLabel("Email").fill(EMAIL);
    await other.getByRole("button", { name: "Send code" }).click();
    const secondCode = await enterMailedCode(other, EMAIL, firstCode);
    expect(secondCode).not.toBe(firstCode);

    await expect(other.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
    // The same screens, word for word, from events that came down from the server.
    expect(await screenText(other, "/", "Tere tagasi!")).toBe(homeOne);
    expect(await screenText(other, "/progress", "phrases learned")).toBe(progressOne);

    // And the session carries on from the same place: the planner serves the same first screen.
    expect(await firstScreenOfSession(other)).toBe(sessionOne);
  } finally {
    await second.close();
  }
});
