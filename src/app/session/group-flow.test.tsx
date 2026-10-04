// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionController } from "@/client/session-controller";
import type { UseProgress } from "@/client/use-progress";
import { phraseGroups } from "@/components/exercise/phrase-groups";
import type { ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import type { SessionKind } from "@/domain/planner";
import { apply, emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { practiseLesson } from "./lesson-intro.fixtures";
import { groupToShow } from "./phrase-group-gate";
import { SessionLoop } from "./session-loop";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/session",
}));
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "test-commit" } }));
vi.mock("@/components/report/post-report", () => ({ postReport: vi.fn() }));

const LESSON = CONTENT.units[0]!.lessons[0]!;
const LESSON_KIND: SessionKind = { kind: "lesson" };
// Cards from an earlier session come back in a review.
const REVIEW_KIND: SessionKind = { kind: "review" };
const GROUPS = phraseGroups(LESSON);
const LIVE = GROUPS.flat();

const stamp = (input: object, n: number): ProgressEvent =>
  ({ ...input, id: `e${String(n)}`, at: Date.now() - 3_600_000, offsetMin: 0 }) as ProgressEvent;

function progressOf(state: ProgressState): UseProgress {
  let n = 0;
  return {
    state,
    isLoaded: true,
    record: (input: object) => stamp(input, n++),
  } as unknown as UseProgress;
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const keyOf = (text: string) => text.replace(/[.?!,]/g, "").toLowerCase();

/** The rows' Estonian first words, to tell which group's screen is up. */
function groupOnScreen(): number | null {
  const list = screen.queryByRole("list", { name: "Phrases" });
  if (!list || !screen.queryByRole("button", { name: "Practice these" })) return null;
  return GROUPS.findIndex((g) => g.every((i) => list.textContent.includes(i.et)));
}

/** Answers the card on screen right (tiles or typed) and presses Continue; returns its item id. */
function answerRight(): string {
  const prompt = screen.getByText("Build it in Estonian").parentElement?.textContent ?? "";
  const item = LIVE.find((i) => prompt.endsWith(i.en));
  if (!item) throw new Error(`no item for the card: ${prompt}`);
  for (const word of item.et.split(" ")) {
    const tile = [...document.querySelectorAll<HTMLElement>('[data-tile^="bank-"]')].find(
      (t) => keyOf(t.textContent) === keyOf(word) && t.getAttribute("aria-hidden") !== "true",
    );
    if (!tile) throw new Error(`no tile for ${word}`);
    fireEvent.click(tile);
  }
  fireEvent.click(screen.getByRole("button", { name: "Check" }));
  const sheet = screen.getByRole("status", { name: "Feedback" });
  fireEvent.click(within(sheet).getByRole("button", { name: "Continue" }));
  return item.id;
}

describe("a phrase group's screen in the session", () => {
  it("shows each group right before its first card, with only that group's rows", () => {
    render(<SessionLoop progress={progressOf(emptyState())} kind={LESSON_KIND} isGuest={false} />);
    practiseLesson();
    const order: string[] = [];
    const answered = new Set<string>();
    for (let n = 0; n < 60 && answered.size < LIVE.length; n += 1) {
      const group = groupOnScreen();
      if (group === null) {
        const id = answerRight();
        answered.add(id);
        order.push(id);
        continue;
      }
      const rows = within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem");
      expect(rows).toHaveLength(GROUPS[group]?.length ?? -1);
      order.push(`group ${String(group)}`);
      fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
      expect(screen.getByRole("button", { name: "Check" })).toBeTruthy();
    }
    const labels = order.map((o) =>
      o.startsWith("group") ? o : String(LIVE.findIndex((i) => i.id === o)),
    );
    expect(labels).toEqual(
      "0 1 2 3 group-1 4 5 6 group-2 7 8 9 group-3 10 11 12"
        .split(" ")
        .map((l) => l.replace("-", " ")),
    );
    expect(order.filter((o) => o.startsWith("group"))).toEqual(["group 1", "group 2", "group 3"]);
    for (const g of [1, 2, 3]) {
      const at = order.indexOf(`group ${String(g)}`);
      const ids = new Set(GROUPS[g]?.map((i) => i.id));
      expect(order.findIndex((o) => ids.has(o))).toBe(at + 1);
    }
  });
});

describe("a phrase group's screen for cards from an earlier session", () => {
  const introduced = () =>
    apply(emptyState(), stamp({ kind: "lesson", ref: LESSON.id, data: {} }, 99), CONTENT);

  it("opens a round of never-answered cards with their group", () => {
    render(<SessionLoop progress={progressOf(introduced())} kind={REVIEW_KIND} isGuest={false} />);
    expect(groupOnScreen()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
    expect(screen.getByRole("button", { name: "Check" })).toBeTruthy();
    answerRight();
    expect(groupOnScreen()).toBeNull();
  });

  it("never shows a group before a card answered before", () => {
    const first = LIVE[0]!;
    const answer = stamp(
      {
        kind: "answer",
        ref: first.id,
        data: { mode: "tiles", result: "ok", rating: 3, ms: 4000, answer: first.et },
      },
      100,
    );
    const state = apply(introduced(), answer, CONTENT);
    expect(state.cards[first.id]?.reps).toBeGreaterThan(0);
    const controller = {
      progress: () => state,
      session: () => ({ kind: REVIEW_KIND }),
    } as unknown as SessionController;
    expect(groupToShow(controller, first.id)).toBeNull();
    expect(groupToShow(controller, LIVE[1]!.id)).toMatchObject({ index: 0, count: 4 });
  });

  it("never shows a group in a unit test, though its phrases were never answered", () => {
    const controller = {
      progress: () => emptyState(),
      session: () => ({ kind: { kind: "test", unit: 1, mode: "out" } }),
    } as unknown as SessionController;
    expect(groupToShow(controller, LIVE[0]!.id)).toBeNull();
  });
});
