// Shared steps of the learner flows: play lesson 1 as a guest, save with a code.
import { expect, type Page } from "@playwright/test";

import { expectNoSeriousViolations } from "./axe";
import { mailCodes } from "./server-log";
import { answerCard, currentStep, lessonOneIds, practiseLesson } from "./session";

/**
 * From the session's first screen: lesson 1's intro, then cards (and the screen before each later
 * group of phrases) until every
 * phrase of lesson 1 has been answered once (counted from the content), and the guest ends the
 * session early. A timed session has one new lesson (P4), so no later lesson shows up.
 */
export async function playLessonOne(page: Page): Promise<void> {
  // Each kind of screen and its answer sheet is checked with axe the first time it shows.
  const checked = new Set<string>();
  const todo = lessonOneIds();
  let intros = 0;
  for (let screens = 0; todo.size > 0; screens++) {
    if (screens > 80)
      throw new Error(`lesson 1 phrases left after 80 screens: ${[...todo].join()}`);
    const step = await currentStep(page);
    if (!checked.has(step)) {
      checked.add(step);
      await expectNoSeriousViolations(page);
    }
    if (step === "lesson") {
      // The intro, then the screens before the second, third and fourth group of phrases.
      if (++intros > 4)
        throw new Error(
          `a fifth lesson screen came with lesson 1 phrases left: ${[...todo].join()}`,
        );
      await practiseLesson(page);
      continue;
    }
    if (step === "said" || step === "shadow")
      throw new Error(`${step} came with lesson 1 phrases left: ${[...todo].join()}`);
    const id = await answerCard(page, step);
    if (id) todo.delete(id);
    if (!checked.has(`${step} sheet`)) {
      checked.add(`${step} sheet`);
      await expectNoSeriousViolations(page);
    }
    await page.getByRole("button", { name: "Continue" }).click();
  }

  // Ending the first session early leads to the same save prompt as finishing it (P5).
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByRole("heading", { name: "End the session?" })).toBeVisible();
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "End session" }).last().click();
}

/**
 * Opens the log-in screen by its address. Waits for the page's scripts: until they run, "Send
 * code" submits the form the browser's way and the code step never shows.
 */
export async function openLogIn(page: Page): Promise<void> {
  await page.goto("/save?mode=login");
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/**
 * Fills the email on the screen showing the email field, clicks "Send code" and types the code
 * mailed for that click. Mails logged before the click are older sign-ins and are ignored.
 */
export async function signInWithCode(page: Page, email: string): Promise<string> {
  await page.getByLabel("Email").fill(email);
  const before = mailCodes(email).length;
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  await expectNoSeriousViolations(page);
  await expect.poll(() => mailCodes(email).length).toBeGreaterThan(before);
  const code = mailCodes(email)[before] ?? "";
  await page.getByLabel("6-digit code").fill(code);
  return code;
}

/** The save prompt after the first session: email, code. Returns the phrase count it showed and the code. */
export async function saveWithCode(
  page: Page,
  email: string,
): Promise<{ phrases: number; code: string }> {
  await expect(page.getByRole("heading", { name: "Keep your progress" })).toBeVisible();
  const prompt = await page.getByText(/^Your first \d+ phrases/).innerText();
  const phrases = Number(/\d+/.exec(prompt)?.[0]);
  expect(phrases).toBeGreaterThan(1);
  await expectNoSeriousViolations(page);

  const code = await signInWithCode(page, email);
  return { phrases, code };
}
