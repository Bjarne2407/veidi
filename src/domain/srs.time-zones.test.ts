import { afterEach, describe, expect, it, vi } from "vitest";

import type { Rating } from "@/contracts/events";
import type { SrsCard } from "@/contracts/progress";
import { dayKey, daysBetween } from "@/domain/days";
import { newCard, retrievability, review } from "@/domain/srs";

// Decision A15: every event carries the UTC offset of the device that made it,
// so the same log replays to the same days and cards on any device.
const utc = (iso: string): number => Date.parse(`${iso}Z`);
const EET = 120; // Tallinn in winter, minutes east of UTC
const CET = 60; // Berlin in winter

interface Answer {
  id: string;
  ref: string;
  at: number;
  offsetMin: number;
  rating: Rating;
}

// Made on a Tallinn phone. The night answers are between 04:00 and 05:00
// Tallinn time, which is 03:00 to 04:00 in Berlin: a day earlier there.
const log: Answer[] = [
  { id: "e1", ref: "a", at: utc("2026-01-12T08:00:00"), offsetMin: EET, rating: 3 },
  { id: "e2", ref: "a", at: utc("2026-01-12T08:10:00"), offsetMin: EET, rating: 3 },
  { id: "e3", ref: "b", at: utc("2026-01-12T20:00:00"), offsetMin: EET, rating: 3 },
  { id: "e4", ref: "b", at: utc("2026-01-12T20:10:00"), offsetMin: EET, rating: 3 },
  { id: "e5", ref: "a", at: utc("2026-01-13T02:30:00"), offsetMin: EET, rating: 1 },
  { id: "e6", ref: "b", at: utc("2026-01-13T02:40:00"), offsetMin: EET, rating: 3 },
  { id: "e7", ref: "a", at: utc("2026-01-15T02:45:00"), offsetMin: EET, rating: 3 },
];
const now = { at: utc("2026-01-20T02:30:00"), offsetMin: EET };

// What a device derives from the log: day keys, day gaps and cards.
function replay() {
  const cards = new Map<string, SrsCard>();
  const last = new Map<string, Answer>();
  const gaps: number[] = [];
  for (const answer of log) {
    const previous = last.get(answer.ref);
    if (previous) {
      gaps.push(daysBetween(previous.at, previous.offsetMin, answer.at, answer.offsetMin));
    }
    const card = cards.get(answer.ref) ?? newCard();
    cards.set(answer.ref, review(card, answer.rating, answer.at, answer.offsetMin, answer.id));
    last.set(answer.ref, answer);
  }
  return {
    days: log.map(({ at, offsetMin }) => dayKey(at, offsetMin)),
    gaps,
    cards: Object.fromEntries(cards),
    recall: [...cards.values()].map((card) => retrievability(card, now.at, now.offsetMin)),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("replaying one log on devices in different zones", () => {
  it("puts the night answers on a different day in Berlin time than in Tallinn time", () => {
    for (const { at } of log.slice(4)) expect(dayKey(at, CET)).not.toBe(dayKey(at, EET));
  });

  it("gives a Tallinn and a Berlin device the same days, gaps, S, D and due", () => {
    vi.stubEnv("TZ", "Europe/Tallinn");
    const tallinn = replay();
    vi.stubEnv("TZ", "Europe/Berlin");
    const berlin = replay();
    expect(berlin).toEqual(tallinn);
    expect(tallinn.days).toEqual([
      "2026-01-12",
      "2026-01-12",
      "2026-01-12",
      "2026-01-12",
      "2026-01-13",
      "2026-01-13",
      "2026-01-15",
    ]);
    expect(tallinn.gaps).toEqual([0, 0, 1, 1, 2]);
  });

  it("follows the event's offset, not the device's", () => {
    vi.stubEnv("TZ", "Europe/Berlin");
    const asStored = replay();
    const readInBerlin = log.map((answer) => ({ ...answer, offsetMin: CET }));
    const cards = new Map<string, SrsCard>();
    for (const { ref, at, offsetMin, rating, id } of readInBerlin) {
      cards.set(ref, review(cards.get(ref) ?? newCard(), rating, at, offsetMin, id));
    }
    expect(cards.get("b")!.stabilityDays).not.toBe(asStored.cards.b!.stabilityDays);
  });
});
