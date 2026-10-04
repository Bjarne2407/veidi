// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UseProgress } from "@/client/use-progress";
import type { ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { card } from "@/domain/__fixtures__/planner-content";
import type * as Grading from "@/domain/grading";
import type { SessionKind } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { practiseLesson, toPhrases } from "./lesson-intro.fixtures";
import { SessionLoop } from "./session-loop";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => "/session",
}));
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "test-commit" } }));
vi.mock("@/components/report/post-report", () => ({ postReport: vi.fn() }));
// Some tests answer every card right whatever is entered, so they need not read the prompt.
const grading = vi.hoisted(() => ({ allRight: false }));
vi.mock("@/domain/grading", async (importOriginal) => {
  const actual = await importOriginal<typeof Grading>();
  return {
    ...actual,
    grade: (...args: Parameters<typeof actual.grade>) =>
      grading.allRight ? "ok" : actual.grade(...args),
  };
});

const LESSON = CONTENT.units[0]?.lessons[0];
const events: ProgressEvent[] = [];

// A progress stand-in: the controller keeps its own copy, so record only has to stamp and return.
const progressOf = (state: ProgressState) =>
  ({
    state,
    isLoaded: true,
    record: (input: object) => {
      const event = { ...input, id: `e${String(events.length)}`, at: Date.now(), offsetMin: 0 };
      events.push(event as ProgressEvent);
      return event;
    },
  }) as unknown as UseProgress;
const progress = progressOf(emptyState());

beforeEach(() => {
  events.length = 0;
  grading.allRight = false;
  push.mockReset();
  replace.mockReset();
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

const setup = (isGuest = false) =>
  render(<SessionLoop progress={progress} kind={{ kind: "lesson" }} isGuest={isGuest} />);

// Practising starts with the lesson's sound drill: pick the first word each trial, then go on.
function practise() {
  practiseLesson();
  while (screen.queryByText("Which word did you hear?")) {
    fireEvent.keyDown(screen.getByText("Which word did you hear?"), { key: "1" });
    const sheet = screen.getByRole("status", { name: "Feedback" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Continue" }));
  }
}

describe("session loop", () => {
  it("opens with the first lesson and records it when practising starts", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: LESSON?.title ?? "" })).toBeTruthy();
    practise();
    expect(events.filter((e) => e.kind !== "time").map((e) => [e.kind, e.ref])).toEqual([
      ["lesson", LESSON?.id],
    ]);
    expect(screen.queryByRole("region", { name: "New lesson" })).toBeNull();
    expect(screen.getByRole("button", { name: "Check" })).toBeTruthy();
  });

  it("has exactly one main landmark holding the top bar and the lesson", () => {
    setup();
    toPhrases();
    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(1);
    expect(within(mains[0]!).getByRole("progressbar")).toBeTruthy();
    expect(within(mains[0]!).getByRole("list", { name: "Phrases" })).toBeTruthy();
  });

  it("puts a report button in the open phrase only, besides the top bar's", () => {
    setup();
    toPhrases();
    const phrases = screen.getByRole("list", { name: "Phrases" });
    expect(within(phrases).queryByRole("button", { name: "Report a mistake" })).toBeNull();
    fireEvent.click(within(phrases).getAllByRole("button", { expanded: false })[0]!);
    expect(within(phrases).getAllByRole("button", { name: "Report a mistake" })).toHaveLength(1);
  });

  it("shows the answer sheet after Check and moves to the next card on Continue", () => {
    setup();
    practise();
    const prompt = screen.getByText("Build it in Estonian").parentElement?.textContent;
    const bank = document.querySelector<HTMLElement>('[data-tile^="bank-"]');
    if (!bank) throw new Error("no tile");
    fireEvent.click(bank);
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(events.at(-1)?.kind).toBe("answer");
    fireEvent.click(within(sheet).getByRole("button", { name: "Continue" }));
    expect(screen.queryByRole("status", { name: "Feedback" })).toBeNull();
    expect(screen.getByText("Build it in Estonian").parentElement?.textContent).not.toBe(prompt);
  });

  it("offers a report flag with the answer sheet", () => {
    setup();
    practise();
    const bank = document.querySelector<HTMLElement>('[data-tile^="bank-"]');
    if (bank) fireEvent.click(bank);
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByRole("button", { name: "Report a mistake" })).toBeTruthy();
  });

  it("ends the session, logging the time so far, and goes home when the learner leaves", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    setup();
    practise();
    events.length = 0;
    vi.setSystemTime(Date.now() + 90_000);
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    expect(events.map((e) => e.kind)).toEqual(["time"]);
    expect(push).toHaveBeenCalledWith("/");
    vi.useRealTimers();
  });

  it("sends a guest who ends early to the save prompt", () => {
    setup(true);
    practise();
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    expect(push).toHaveBeenCalledWith("/save");
  });

  it("opens the report sheet for the card from the top bar flag", async () => {
    const { postReport } = await import("@/components/report/post-report");
    vi.mocked(postReport).mockResolvedValue({ id: "6f9619ff-8b86-4d11-b42d-00c04fc964ff" });
    setup();
    practise();
    fireEvent.click(screen.getAllByRole("button", { name: "Report a mistake" })[0]!);
    fireEvent.click(await screen.findByRole("button", { name: "Estonian is wrong" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    await waitFor(() => {
      expect(postReport).toHaveBeenCalledWith(
        expect.objectContaining({
          itemId: expect.stringMatching(/^[a-z0-9-]+$/) as string,
          context: expect.objectContaining({ mode: "tiles", path: "/session" }) as object,
        }),
      );
    });
  });
});

const LIVE = LESSON?.items.filter((i) => !i.removed).map((i) => i.id) ?? [];
const summary = () => screen.queryByRole("heading", { name: "Homseni!" });

// One move of a learner who gets everything right; false once the summary shows.
function move(): boolean {
  if (summary()) return false;
  const sheet = screen.queryByRole("status", { name: "Feedback" });
  const tile = document.querySelector<HTMLElement>('[data-tile^="bank-"]');
  const box = screen.queryByRole("textbox");
  if (sheet) fireEvent.click(within(sheet).getByRole("button", { name: "Continue" }));
  else if (screen.queryByRole("button", { name: "Practice these" }))
    fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
  else if (tile ?? box) {
    if (tile) fireEvent.click(tile);
    else if (box) fireEvent.change(box, { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
  } else fireEvent.click(screen.getByRole("button", { name: /^(Done|Continue)$/ }));
  return true;
}

// The round walks every card of lesson 1 twice through the UI: far past 5 s on a loaded machine.
describe("a lesson round", { timeout: 30_000 }, () => {
  it("names itself New lesson and ends with the summary after the lesson's cards", () => {
    grading.allRight = true;
    setup();
    expect(screen.getByText("New lesson", { selector: "span" })).toBeTruthy();
    practise();
    for (let n = 0; n < 300 && move(); n++);
    expect(summary()).toBeTruthy();
    const answered = events.flatMap((e) => (e.kind === "answer" ? [e.ref] : []));
    expect(new Set(answered)).toEqual(new Set(LIVE));
    expect(answered).toHaveLength(2 * LIVE.length);
  });
});

describe("keep going after a round", () => {
  const ALL_LESSONS = CONTENT.units.flatMap((u) => u.lessons.map((l) => l.id));
  const DIALOGUES = CONTENT.units.flatMap((u) => (u.dialogue ? [u.dialogue.id] : []));
  // Every lesson introduced and every dialogue played: no lesson to start, no dialogue waiting.
  const allDone = (cards: ProgressState["cards"] = {}): ProgressState => ({
    ...emptyState(),
    lessons: Object.fromEntries(ALL_LESSONS.map((id) => [id, "2026-09-01"])),
    dialogues: Object.fromEntries(
      DIALOGUES.map((id) => [id, { day: "2026-09-01", score: 1, of: 1 }]),
    ),
    cards,
  });
  // A round with nothing to do goes to the summary at once.
  const ended = (state: ProgressState, kind: SessionKind) =>
    render(<SessionLoop progress={progressOf(state)} kind={kind} isGuest={false} />);
  const keepGoing = () => screen.queryByRole("button", { name: /Keep going/ });

  it("starts a new lesson when one is available", () => {
    ended(emptyState(), { kind: "review" });
    expect(summary()).toBeTruthy();
    fireEvent.click(keepGoing()!);
    expect(screen.getByText("New lesson", { selector: "span" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: LESSON?.title ?? "" })).toBeTruthy();
  });

  it("starts a review when no lesson is available and cards are due", () => {
    const due = card({ dueAtMs: Date.now() - 60_000, lastReviewAtMs: Date.now() - 86_400_000 });
    ended(allDone({ [LIVE[0]!]: due }), { kind: "lesson" });
    expect(summary()).toBeTruthy();
    fireEvent.click(keepGoing()!);
    expect(screen.getByText("Review", { selector: "span" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Check" })).toBeTruthy();
  });

  it("has no Keep going with no lesson, nothing due and no leftovers", () => {
    ended(allDone(), { kind: "review" });
    expect(summary()).toBeTruthy();
    expect(keepGoing()).toBeNull();
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
  });
});

describe("a unit test round", { timeout: 30_000 }, () => {
  const unit1 = CONTENT.units[0]!;
  // Unit 1's lessons all introduced, each live phrase a card: its gate test is offered.
  const learned: ProgressState = {
    ...emptyState(),
    lessons: Object.fromEntries(unit1.lessons.map((l) => [l.id, "2026-09-01"])),
    cards: Object.fromEntries(
      unit1.lessons.flatMap((l) => l.items.filter((i) => !i.removed).map((i) => [i.id, card()])),
    ),
  };
  const gate = (): SessionKind => ({ kind: "test", unit: 1, mode: "gate" });
  const start = () =>
    render(<SessionLoop progress={progressOf(learned)} kind={gate()} isGuest={false} />);
  const passed = () => screen.queryByRole("heading", { name: "Passed" });

  // One move of a learner who gets everything right.
  function answer() {
    const sheet = screen.queryByRole("status", { name: "Feedback" });
    if (sheet) return fireEvent.click(within(sheet).getByRole("button", { name: "Continue" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
  }

  it("counts its answers in the top bar under its own name", () => {
    grading.allRight = true;
    start();
    expect(screen.getByText("Unit 1 test", { selector: "span" })).toBeTruthy();
    expect(screen.getByText("0 of 20")).toBeTruthy();
    answer();
    answer();
    expect(screen.getByText("1 of 20")).toBeTruthy();
  });

  it("ends on the result, not the summary, once the last answer is in", () => {
    grading.allRight = true;
    start();
    for (let n = 0; n < 100 && !passed(); n++) answer();
    expect(passed()).toBeTruthy();
    expect(screen.getByText("20 of 20")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Homseni!" })).toBeNull();
    expect(events.filter((e) => e.kind === "test")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(push).toHaveBeenCalledWith("/");
  });

  it("opens a lesson through the URL from Start unit 2, leaving the test's address", () => {
    grading.allRight = true;
    start();
    for (let n = 0; n < 100 && !passed(); n++) answer();
    fireEvent.click(screen.getByRole("button", { name: "Start unit 2" }));
    expect(replace).toHaveBeenCalledExactlyOnceWith("/session?kind=lesson");
    expect(push).not.toHaveBeenCalled();
  });

  it("goes home with no result and no test event when the learner closes it mid-test", () => {
    grading.allRight = true;
    start();
    answer();
    answer();
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    expect(push).toHaveBeenCalledWith("/");
    expect(passed()).toBeNull();
    expect(screen.queryByRole("heading", { name: "Not yet" })).toBeNull();
    expect(events.some((e) => e.kind === "test")).toBe(false);
  });
});
