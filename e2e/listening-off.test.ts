import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";

import { contentSchema, type Item } from "@/contracts/content";
import { type ProgressEvent, RATING } from "@/contracts/events";
import { modeFor } from "@/domain/planner";
import { replay } from "@/domain/reducer";
import { content } from "@/generated/content";
import { db } from "@/server/db/client";
import { event, user } from "@/server/db/schema";

import { openLogIn, signInWithCode } from "./accounts";
import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";
import {
  answerCard,
  canNowSay,
  cantListen,
  cardItemId,
  currentStep,
  dontKnow,
  lessonIntro,
  nextCard,
  phraseOf,
  practiseLesson,
} from "./session";

test.use({ viewport: { width: 375, height: 812 } });

const EMAIL = "anna@example.com";
const DAY = 86_400_000;
const REVIEW = /^Review \d+ phrases?$/;

const parsed = contentSchema.parse(content);
const unitOne = parsed.units[0]?.lessons ?? [];
const liveItems = (): Item[] =>
  unitOne.flatMap((lesson) => lesson.items.filter((item) => !item.removed));

// Unit 1 learned a month ago: introduced, then answered right on three days, so every card is in
// review state and due. Which cards are dictation follows from the hash (P15), not from chance.
function seededEvents(): ProgressEvent[] {
  const now = Date.now();
  const base = { offsetMin: 0 } as const;
  const events: ProgressEvent[] = unitOne.map((lesson) => ({
    ...base,
    id: uuidv7({ msecs: now - 31 * DAY }),
    at: now - 31 * DAY,
    kind: "lesson",
    ref: lesson.id,
    data: {},
  }));
  for (const day of [30, 29, 28]) {
    for (const item of liveItems()) {
      const at = now - day * DAY;
      events.push({
        ...base,
        id: uuidv7({ msecs: at }),
        at,
        kind: "answer",
        ref: item.id,
        data: {
          mode: day === 30 ? "tiles" : "produce",
          result: "ok",
          rating: RATING.good,
          ms: 3000,
        },
      });
    }
  }
  return events;
}

async function seedReviewState(userId: string, events: ProgressEvent[]): Promise<void> {
  await db.insert(event).values(events.map((e) => ({ ...e, userId, at: new Date(e.at) })));
}

// The seeded cards that a review shows as dictation, by the planner's own rule.
function dictationCards(events: ProgressEvent[]): number {
  const progress = replay(events, parsed);
  const items = new Map(liveItems().map((item) => [item.id, item]));
  return Object.entries(progress.cards).filter(([id, card]) => {
    const item = items.get(id);
    return (
      item !== undefined && card.state === "review" && modeFor({ id, item, card }) === "dictate"
    );
  }).length;
}

// Answers cards, right, until a dictation card shows.
async function toDictation(page: Page): Promise<void> {
  for (let cards = 0; cards < 40; cards++) {
    const step = await nextCard(page);
    if (step === "dictation") return;
    await answerCard(page, step);
    await page.getByRole("button", { name: "Continue" }).click();
  }
  throw new Error("no dictation card in 40 cards");
}

test("a guest taps I don't know on a card and sees the answer", async ({ page }) => {
  await freshDatabase();
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await practiseLesson(page);
  const step = await nextCard(page);
  if (step === "dictation") throw new Error("a new lesson has no dictation card");
  const id = await cardItemId(page, step);

  await dontKnow(page);
  const sheet = page.getByRole("status", { name: "Feedback" });
  await expect(sheet).toContainText("Not quite");
  await expect(sheet).toContainText(phraseOf(id));
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Continue" }).click();
});

test("Can't listen now turns listening off for the session and in Settings, and Settings turns it back on", async ({
  page,
}) => {
  await freshDatabase();
  await openLogIn(page);
  await signInWithCode(page, EMAIL);
  const signedIn = () => db.select({ id: user.id }).from(user).where(eq(user.email, EMAIL));
  await expect.poll(async () => (await signedIn()).length).toBe(1);
  const [row] = await signedIn();
  if (!row) throw new Error("no user after sign-in");
  const events = seededEvents();
  expect(dictationCards(events)).toBeGreaterThan(5);
  await seedReviewState(row.id, events);

  await page.goto("/");
  await page.getByRole("button", { name: REVIEW }).click();
  await toDictation(page);
  await expect(page.getByRole("button", { name: "Can't listen now" })).toBeVisible();

  await cantListen(page);
  const sheet = page.getByRole("status", { name: "Listening is off" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("Listening is off");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Continue" }).click();

  // The rest of the session: cards to type or fill, no sound drill, no dictation.
  for (let cards = 0; cards < 8; cards++) {
    await expect(
      page
        .getByText(/^(Build it|Write|Fill the)/)
        .first()
        .or(lessonIntro(page))
        .or(canNowSay(page)),
    ).toBeVisible();
    expect(await currentStep(page)).not.toBe("sound");
    const step = await nextCard(page);
    expect(step).not.toBe("dictation");
    await expect(page.getByText("Which word did you hear?", { exact: true })).toHaveCount(0);
    await answerCard(page, step);
    await page.getByRole("button", { name: "Continue" }).click();
  }
  await page.getByRole("button", { name: "End session" }).click();
  await page.getByRole("button", { name: "End session" }).last().click();
  await expect(page).not.toHaveURL(/\/session/);

  // Settings shows it off; turning it on brings dictation back.
  await page.goto("/settings");
  const listening = page.getByRole("switch", { name: "Listening exercises" });
  await expect(listening).not.toBeChecked();
  await expectNoSeriousViolations(page);
  await listening.click();
  await expect(listening).toBeChecked();
  await page.reload();
  await expect(page.getByRole("switch", { name: "Listening exercises" })).toBeChecked();

  await page.goto("/");
  await page.getByRole("button", { name: REVIEW }).click();
  await toDictation(page);
  await expect(page.getByRole("button", { name: "Can't listen now" })).toBeVisible();
});
