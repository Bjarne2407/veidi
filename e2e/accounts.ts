// Shared steps of the learner flows: play lesson 1 as a guest, save with a code.
import { expect, type Page } from "@playwright/test";

import { expectNoSeriousViolations } from "./axe";
import { latestMailCode } from "./server-log";
import { answerCard, currentStep, lessonOneIds } from "./session";

/**
 * From the session's first screen: lesson 1's intro, its sound drill, then cards until every
 * phrase of lesson 1 has been answered once (counted from the content), and the guest ends the
 * session early. A timed session has one new lesson (P4), so no later lesson shows up.
 */
export async function playLessonOne(page: Page): Promise<void> {
  // Each kind of screen and its answer sheet is checked with axe the first time it shows.
  const checked = new Set<string>();
  const todo = lessonOneIds();
  let introduced = false;
  for (let screens = 0; todo.size > 0; screens++) {
    if (screens > 80)
      throw new Error(`lesson 1 phrases left after 80 screens: ${[...todo].join()}`);
    const step = await currentStep(page);
    if (!checked.has(step)) {
      checked.add(step);
      await expectNoSeriousViolations(page);
    }
    if (step === "lesson") {
      if (introduced)
        throw new Error(`a second lesson came with lesson 1 phrases left: ${[...todo].join()}`);
      introduced = true;
      await page.getByRole("button", { name: "Practice these" }).click();
      continue;
    }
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
 * Types the newest code mailed to this address. Waits for a code other than `previous`, so a
 * second sign-in does not reuse the first one.
 */
export async function enterMailedCode(
  page: Page,
  email: string,
  previous?: string,
): Promise<string> {
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  await expectNoSeriousViolations(page);
  await expect
    .poll(() => {
      const code = latestMailCode(email);
      return code !== previous ? code : undefined;
    })
    .toMatch(/^\d{6}$/);
  const code = latestMailCode(email) ?? "";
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

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  const code = await enterMailedCode(page, email);
  return { phrases, code };
}
