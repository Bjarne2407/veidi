// Drives the learner's session screens by what a person sees.
import { expect, type Locator, type Page } from "@playwright/test";

import { content } from "@/generated/content";

interface Answer {
  id: string;
  et: string;
  cloze: string | undefined;
}

// The Estonian answer for each English prompt. A repeated prompt keeps its first item; removed items are never asked.
const ANSWERS = new Map<string, Answer>();
for (const unit of content.units) {
  for (const lesson of unit.lessons) {
    for (const item of lesson.items) {
      if ("removed" in item) continue;
      if (!ANSWERS.has(item.en)) {
        ANSWERS.set(item.en, {
          id: item.id,
          et: item.et,
          cloze: "cloze" in item ? item.cloze : undefined,
        });
      }
    }
  }
}

/** The Estonian text of a content item, as the admin inbox shows it for a report. */
export function phraseOf(id: string): string {
  const found = [...ANSWERS.values()].find((answer) => answer.id === id);
  if (!found) throw new Error(`no content item ${id}`);
  return found.et;
}

async function promptAfter(page: Page, label: string): Promise<Answer> {
  const prompt = await page
    .getByText(label, { exact: true })
    .locator("xpath=following-sibling::p")
    .innerText();
  const answer = ANSWERS.get(prompt);
  if (!answer) throw new Error(`no content item with the English prompt "${prompt}"`);
  return answer;
}

// Taps the words of the sentence in order; a tile is identified by its text on the bank.
async function buildSentence(page: Page, sentence: string): Promise<void> {
  for (const word of sentence.split(/\s+/)) {
    const tile = page
      .locator('[data-tile^="bank-"]')
      .filter({ hasText: new RegExp(`^${word.replace(/[.?!]/g, "\\$&")}$`) });
    await tile.first().click();
  }
}

/** The new-lesson screen: its region, whichever card of the lesson is showing. */
export function lessonIntro(page: Page): Locator {
  return page.getByRole("region", { name: "New lesson" });
}

/** From any card of a lesson intro: steps through the cards and presses "Practice these". */
export async function practiseLesson(page: Page): Promise<void> {
  const practise = page.getByRole("button", { name: "Practice these" });
  const next = page.getByRole("button", { name: "Continue" });
  await expect(lessonIntro(page)).toBeVisible();
  for (let card = 0; card < 20; card++) {
    if (await practise.isVisible()) {
      await practise.click();
      return;
    }
    await next.click();
  }
  throw new Error('"Practice these" did not show after 20 cards of the lesson intro');
}

export type Step = "lesson" | "sound" | "tiles" | "typing" | "cloze" | "dictation";

const LABEL = {
  tiles: "Build it in Estonian",
  typing: "Write in Estonian",
  cloze: "Fill the gap",
  dictation: "Write what you hear",
} as const;

const SOUND_LABEL = "Which word did you hear?";

/**
 * Which activity is on screen: the lesson intro, a sound drill trial or the kind of card. A
 * dialogue quiz is not driven here, and fails with the text of what is showing.
 */
export async function currentStep(page: Page): Promise<Step> {
  const lesson = lessonIntro(page);
  const sound = page.getByText(SOUND_LABEL, { exact: true });
  const screens = (["tiles", "typing", "cloze", "dictation"] as const).map((step) => ({
    step,
    label: page.getByText(LABEL[step], { exact: true }),
  }));
  await expect(
    lesson.or(sound).or(page.getByText(/^(Build it|Write|Fill the)/).first()),
  ).toBeVisible();
  if (await lesson.isVisible()) return "lesson";
  if (await sound.isVisible()) return "sound";
  for (const { step, label } of screens) if (await label.isVisible()) return step;
  throw new Error("no known activity on screen");
}

/** The content id of the card on screen, found by its English prompt. Not for dictation cards. */
export async function cardItemId(
  page: Page,
  step: Exclude<Step, "lesson" | "sound" | "dictation">,
): Promise<string> {
  return (await promptAfter(page, LABEL[step])).id;
}

async function check(page: Page, state: RegExp): Promise<void> {
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByRole("status", { name: "Feedback" })).toContainText(state);
}

/**
 * Answers the card on screen and checks it, so its answer sheet is showing. A dictation card has
 * no text to look up, so it is answered wrong and the sheet says why. A sound drill trial plays
 * audio only, so the first word is picked, as a learner who cannot tell would: right or wrong,
 * the sheet shows. Returns the content id of the phrase, when the screen names one.
 */
export async function answerCard(
  page: Page,
  step: Exclude<Step, "lesson">,
): Promise<string | undefined> {
  if (step === "tiles") {
    const { et, id } = await promptAfter(page, LABEL.tiles);
    await buildSentence(page, et);
    await check(page, /Correct/);
    return id;
  } else if (step === "typing") {
    const { et, id } = await promptAfter(page, LABEL.typing);
    await page.getByRole("textbox", { name: "Your answer" }).fill(et);
    await check(page, /Correct/);
    return id;
  } else if (step === "cloze") {
    const { cloze, id } = await promptAfter(page, LABEL.cloze);
    await page.getByRole("textbox", { name: "Missing word" }).fill(cloze ?? "");
    await check(page, /Correct/);
    return id;
  } else if (step === "sound") {
    await page.locator("button:has(> b)").first().click();
    await expect(page.getByRole("status", { name: "Feedback" })).toContainText(/Õige|That was/);
    return undefined;
  }
  await page.getByRole("textbox", { name: "Your answer" }).fill("x");
  await check(page, /Not quite/);
  return undefined;
}

/**
 * From a session screen after the lesson intro: answers sound drill trials until a card is
 * showing, and returns its kind. Sound trials make no answer events, cards do.
 */
export async function nextCard(page: Page): Promise<Exclude<Step, "lesson" | "sound">> {
  for (;;) {
    const step = await currentStep(page);
    if (step === "lesson") throw new Error("a lesson intro, not a card");
    if (step !== "sound") return step;
    await answerCard(page, step);
    await page.getByRole("button", { name: "Continue" }).click();
  }
}

/** The content ids of lesson 1's phrases, as `answerCard` reports them. */
export function lessonOneIds(): Set<string> {
  const lesson = content.units[0].lessons[0];
  const ids = new Set<string>();
  for (const item of lesson.items) {
    // Removed items stay in the file but are never served.
    if ("removed" in item) continue;
    const id = ANSWERS.get(item.en)?.id;
    if (id) ids.add(id);
  }
  return ids;
}

/** Events the browser still holds for the server: the outbox of every queue database (src/client/queue.ts). */
export async function eventsInOutbox(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const queues = (await indexedDB.databases()).filter((entry) =>
      entry.name?.startsWith("veidi-queue-"),
    );
    let waiting = 0;
    for (const { name } of queues) {
      const opened = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name ?? "");
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(new Error(`could not open ${name ?? ""}`));
        };
      });
      waiting += await new Promise<number>((resolve, reject) => {
        const request = opened.transaction("outbox").objectStore("outbox").count();
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(new Error("could not count the outbox"));
        };
      });
      opened.close();
    }
    return waiting;
  });
}
