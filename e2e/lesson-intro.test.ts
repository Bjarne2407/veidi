import type { Locator, Page } from "@playwright/test";

import { content } from "@/generated/content";

import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";
import {
  answerCard,
  canNowSay,
  currentStep,
  lessonIntro,
  nextCard,
  walkToCanNowSay,
} from "./session";

test.use({ viewport: { width: 375, height: 812 } });

const SCREENS = 4;
const TITLE = content.units[0].lessons[0].title;
const GROUP_ROWS = [4, 3, 3, 3];

// The window does not scroll in a session: the first ancestor with overflow-y auto or scroll does.
async function scroller(region: Locator, page: Page): Promise<Locator> {
  const marked = await region.evaluate((node) => {
    document.querySelectorAll("[data-test-scroller]").forEach((old) => {
      old.removeAttribute("data-test-scroller");
    });
    for (let el = node.parentElement; el; el = el.parentElement) {
      const { overflowY } = getComputedStyle(el);
      if (overflowY === "auto" || overflowY === "scroll") {
        el.setAttribute("data-test-scroller", "");
        return true;
      }
    }
    return false;
  });
  expect(marked, "the screen has a scrolling ancestor").toBe(true);
  return page.locator("[data-test-scroller]");
}

async function measure(box: Locator) {
  return box.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
    scrollTop: el.scrollTop,
  }));
}

async function expectFits(page: Page, box: Locator, main: string): Promise<void> {
  await expect(page.getByRole("button", { name: main, exact: true })).toBeInViewport({ ratio: 1 });
  const { scrollWidth, clientWidth } = await measure(box);
  expect(scrollWidth, "the scroller scrolls sideways").toBeLessThanOrEqual(clientWidth);
  const page_ = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(page_, "the page is wider than the viewport").toBeLessThanOrEqual(375);
  await expectNoSeriousViolations(page);
}

test("every screen of a fresh guest's first lesson fits a 375 by 812 phone", async ({ page }) => {
  await freshDatabase();
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  const intro = lessonIntro(page);
  await expect(intro).toBeVisible();
  const box = await scroller(intro, page);
  const next = page.getByRole("button", { name: "Continue", exact: true });
  const back = page.getByRole("button", { name: "Back", exact: true });

  await expect(intro.getByText(`1 of ${SCREENS}`, { exact: true })).toBeVisible();
  await expect(intro.getByRole("heading", { level: 1 })).toHaveText(TITLE);

  for (let n = 1; n < SCREENS; n++) {
    await expect(intro.getByText(`${n} of ${SCREENS}`, { exact: true })).toBeVisible();
    await expectFits(page, box, "Continue");
    const { scrollHeight, clientHeight } = await measure(box);
    expect(
      scrollHeight,
      `screen ${n} scrolls (${scrollHeight} > ${clientHeight})`,
    ).toBeLessThanOrEqual(clientHeight);
    if (n === 2) {
      await back.click();
      await expect(intro.getByText(`1 of ${SCREENS}`, { exact: true })).toBeVisible();
      await expect(intro.getByRole("heading", { level: 1 })).toHaveText(TITLE);
      await expect(back).toHaveCount(0);
      await next.click();
      await expect(intro.getByText(`2 of ${SCREENS}`, { exact: true })).toBeVisible();
    }
    await next.click();
  }

  await expect(intro.getByText(`${SCREENS} of ${SCREENS}`, { exact: true })).toBeVisible();
  const phrases = intro.getByRole("list", { name: "Phrases" });
  await expect(phrases).toBeVisible();
  await expectFits(page, box, "Practice these");

  await phrases
    .getByRole("button", { name: /^Play / })
    .first()
    .click();
  await expect(phrases.getByRole("button", { name: "Report a mistake" })).toBeVisible();
  await expectFits(page, box, "Practice these");

  // Four rows fit the phone, so nothing scrolls; the scroll-to-top on Back has nothing to reset.
  const { scrollHeight, clientHeight } = await measure(box);
  expect(scrollHeight, "the phrases screen scrolls").toBeLessThanOrEqual(clientHeight);
  await back.click();
  await expect(intro.getByText(`${SCREENS - 1} of ${SCREENS}`, { exact: true })).toBeVisible();

  await next.click();
  await page.getByRole("button", { name: "Practice these", exact: true }).click();
  expect(await currentStep(page)).not.toBe("lesson");

  // Lesson 1's 13 phrases come in groups of 4, 3, 3 and 3. Answering a group's cards brings the
  // next group's screen before its first card, with only that group's rows.
  let previous = 0;
  for (const [index, rows] of GROUP_ROWS.entries()) {
    if (index > 0) {
      for (let n = 0; n < previous; n++) {
        await answerCard(page, await nextCard(page));
        await page.getByRole("button", { name: "Continue", exact: true }).click();
      }
      await expect(
        intro.getByText(`${index + 1} of ${GROUP_ROWS.length}`, { exact: true }),
      ).toBeVisible();
      await expect(intro.getByRole("heading", { level: 1 })).toHaveText(TITLE);
      await expect(intro.getByRole("list", { name: "Phrases" }).getByRole("listitem")).toHaveCount(
        rows,
      );
      await expectFits(page, await scroller(intro, page), "Practice these");
      await expect(page.getByRole("button", { name: "Continue", exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: "Practice these", exact: true }).click();
      expect(await currentStep(page)).not.toBe("lesson");
    }
    previous = rows;
  }

  // The session's end names what the learner can now say.
  await walkToCanNowSay(page);
  const said = canNowSay(page);
  await expect(said.getByText("You can now say", { exact: true }).first()).toBeVisible();
  await expect(said.getByRole("heading", { level: 1 })).toHaveText(TITLE);
  await expect(said.getByRole("list", { name: "Phrases" })).toBeVisible();
  await expectFits(page, await scroller(said, page), "Continue");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  // A new lesson session holds one lesson (plan 51): after its screen comes the summary. WebKit
  // opens the install sheet over it, which hides the page from the accessibility tree.
  await expect(said).toHaveCount(0);
  await expect(
    page.getByRole("heading", { level: 1, name: "Homseni!", includeHidden: true }),
  ).toBeAttached();
});
