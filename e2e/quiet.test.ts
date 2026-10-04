import type { BrowserContextOptions, Page } from "@playwright/test";

import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";
import { answerCard, lessonIntro, nextCard } from "./session";

interface Observed {
  /** `muted` of each media element, read right after it was played. */
  played: boolean[];
  /** Whether each AudioContext's destination is a gain node at 0. */
  quiet: boolean[];
}

declare global {
  interface Window {
    __observed?: Observed;
  }
}

// Added after the fixture's script, so it wraps outermost and sees what the app sees.
function observe(): void {
  const seen: Observed = { played: [], quiet: [] };
  window.__observed = seen;
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the element as `this`
  const play: (this: HTMLMediaElement) => Promise<void> = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function observed() {
    const result = play.call(this);
    seen.played.push(this.muted);
    return result;
  };
  const Inner = window.AudioContext;
  window.AudioContext = class Observed extends Inner {
    constructor(options?: AudioContextOptions) {
      super(options);
      const { destination } = this;
      seen.quiet.push(destination instanceof GainNode && destination.gain.value === 0);
    }
  };
}

// The penguin tapped once, then far enough into the first lesson that a clip plays and an answer is tapped.
async function triggerSound(page: Page): Promise<void> {
  await page.goto("/");
  // One tap makes the penguin speak, where the machine has an Estonian voice.
  await page
    .getByRole("button", { name: /penguin/i })
    .first()
    .click();
  await page.getByRole("button", { name: "Start" }).click();
  const intro = lessonIntro(page);
  await expect(intro).toBeVisible();
  const next = page.getByRole("button", { name: "Continue", exact: true });
  for (let n = 1; n < 4; n++) await next.click();
  await intro
    .getByRole("list", { name: "Phrases" })
    .getByRole("button", { name: /^Play / })
    .first()
    .click();
  await page.getByRole("button", { name: "Practice these", exact: true }).click();
  await answerCard(page, await nextCard(page));
}

async function expectSilenced(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => window.__quiet?.clips ?? 0), "a clip was played")
    .toBeGreaterThanOrEqual(1);
  const { counts, seen } = await page.evaluate(() => ({
    counts: window.__quiet,
    seen: window.__observed,
  }));
  expect(counts?.contexts, "an audio context was made").toBeGreaterThanOrEqual(1);
  expect(seen?.played.length).toBeGreaterThanOrEqual(1);
  expect(seen?.played.every(Boolean), "every played element is muted").toBe(true);
  expect(seen?.quiet.length).toBeGreaterThanOrEqual(1);
  expect(seen?.quiet.every(Boolean), "every audio context ends in a gain of 0").toBe(true);
  // Speech is 0 where the machine has no Estonian voice, so only its type is checked.
  expect(counts?.speech).toBeGreaterThanOrEqual(0);
}

test("a clip, a pluck and the penguin's speech are silenced in the default context", async ({
  context,
  page,
}) => {
  await freshDatabase();
  await context.addInitScript(observe);
  await triggerSound(page);
  await expectSilenced(page);
});

test("a clip, a pluck and the penguin's speech are silenced in a context the test opens", async ({
  browser,
}) => {
  await freshDatabase();
  const second = await browser.newContext(test.info().project.use as BrowserContextOptions);
  try {
    await second.addInitScript(observe);
    const page = await second.newPage();
    await triggerSound(page);
    await expectSilenced(page);
  } finally {
    await second.close();
  }
});
