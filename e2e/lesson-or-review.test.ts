import type { Locator, Page } from "@playwright/test";

import { content } from "@/generated/content";

import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";
import { answerCard, currentStep, walkToCanNowSay } from "./session";

test.use({ viewport: { width: 375, height: 812 } });

const LESSON = content.units[0].lessons[0];
const LIVE = LESSON.items.filter((item) => !("removed" in item));
const SCREENS = 4;

// The session's kind, left of the meter. The lesson screens' kicker says "New lesson" too, in a p.
function kindLabel(page: Page, kind: "New lesson" | "Review"): Locator {
  return page.locator("span").getByText(kind, { exact: true });
}

// WebKit opens the install sheet over the summary, which hides the page from the accessibility tree.
function summary(page: Page): Locator {
  return page.getByRole("heading", { level: 1, name: "Homseni!", includeHidden: true });
}

const CARD = /^(Build it in Estonian|Write in Estonian|Fill the gap|Write what you hear)$/;

// A dictation card names no phrase on screen; its wrong answer's sheet shows the phrase.
async function dictatedId(page: Page): Promise<string> {
  const feedback = await page.getByRole("status", { name: "Feedback" }).innerText();
  const found = LIVE.filter((item) => feedback.includes(item.et)).sort(
    (a, b) => b.et.length - a.et.length,
  )[0];
  if (!found) throw new Error(`the dictation's answer is not a phrase of lesson 1: ${feedback}`);
  return found.id;
}

// Answers every card of a practice, and the shadowing lines every session ends with, until the
// summary. Returns the content id of each card.
async function practiseToSummary(page: Page): Promise<string[]> {
  const shown: string[] = [];
  const card = page
    .getByText(CARD)
    .or(page.getByText("Which word did you hear?", { exact: true }))
    .or(page.getByText(/^Shadowing · /));
  for (let screens = 0; screens < 50; screens++) {
    await expect(summary(page).or(card).first()).toBeAttached();
    if ((await summary(page).count()) > 0) return shown;
    const step = await currentStep(page);
    if (step === "lesson" || step === "said") {
      throw new Error(`a practice shows only cards, not "${step}"`);
    }
    if (step === "shadow") {
      await page.getByRole("button", { name: "Done", exact: true }).click();
      continue;
    }
    const id = await answerCard(page, step);
    if (step === "dictation") shown.push(await dictatedId(page));
    else if (id !== undefined && step !== "sound") shown.push(id);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
  throw new Error("the practice did not reach the summary after 50 screens");
}

test("a first lesson, then home without a review, and lesson 1 read and practised from Progress", async ({
  page,
}) => {
  await freshDatabase();
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/session\?kind=lesson/);
  await expect(kindLabel(page, "New lesson")).toBeVisible();

  // Every card answered right (a lesson has no dictation, the only card answered wrong).
  await walkToCanNowSay(page);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(summary(page)).toBeAttached();

  // The lesson's cards graduated and are not due: home offers no review.
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible();
  await expect(
    page
      .getByRole("button", { name: /^New lesson: / })
      .or(page.getByText("All done for today.", { exact: true })),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Review \d+ phrases?$/ })).toHaveCount(0);
  await expectNoSeriousViolations(page);

  // Progress: unit 1 is open, lesson 1 links to its page.
  await page.goto("/progress");
  const lessons = page.getByRole("list", { name: "Lessons of unit 1" });
  await expect(lessons).toBeVisible();
  const listId = await lessons.getAttribute("id");
  await expect(page.locator(`button[aria-controls="${listId ?? ""}"]`)).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  const link = lessons.getByRole("link", { name: LESSON.title });
  await expect(link).toHaveAttribute("href", `/lesson/${LESSON.id}`);
  await expectNoSeriousViolations(page);

  // The lesson page: four screens, the last lists all of the lesson's phrases.
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/lesson/${LESSON.id}$`));
  const lesson = page.getByRole("region", { name: "Lesson" });
  await expect(page.getByRole("link", { name: "Progress" })).toBeVisible();
  await expect(page.getByText("Unit 1", { exact: true })).toBeVisible();
  for (let n = 1; n < SCREENS; n++) {
    await expect(lesson.getByText(`${n} of ${SCREENS}`, { exact: true })).toBeVisible();
    if (n === 1) await expectNoSeriousViolations(page);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
  await expect(lesson.getByText(`${SCREENS} of ${SCREENS}`, { exact: true })).toBeVisible();
  await expect(lesson.getByRole("list", { name: "Phrases" })).toHaveCount(1);
  await expect(lesson.getByRole("list", { name: "Phrases" }).getByRole("listitem")).toHaveCount(
    LIVE.length,
  );
  await expectNoSeriousViolations(page);

  // "Practice these": a review-labelled session of lesson 1's phrases, each once.
  await page.getByRole("button", { name: "Practice these", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/session\\?kind=practice&lesson=${LESSON.id}`));
  await expect(kindLabel(page, "Review")).toBeVisible();
  const shown = await practiseToSummary(page);
  const ids = new Set(LIVE.map((item) => item.id));
  for (const id of shown) expect(ids, `card ${id} is not lesson 1's`).toContain(id);
  expect(shown).toHaveLength(LIVE.length);
  expect(new Set(shown).size).toBe(LIVE.length);
});
