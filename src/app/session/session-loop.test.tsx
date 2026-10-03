// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UseProgress } from "@/client/use-progress";
import type { ProgressEvent } from "@/contracts/events";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { practiseLesson, toPhrases } from "./lesson-intro.fixtures";
import { SessionLoop } from "./session-loop";
import { TRIALS } from "./sound-trials";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/session" }));
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "test-commit" } }));
vi.mock("@/components/report/post-report", () => ({ postReport: vi.fn() }));

const LESSON = CONTENT.units[0]?.lessons[0];
const events: ProgressEvent[] = [];

// A progress stand-in: the controller keeps its own copy, so record only has to stamp and return.
const progress = {
  state: emptyState(),
  isLoaded: true,
  record: (input: object) => {
    const event = { ...input, id: `e${String(events.length)}`, at: Date.now(), offsetMin: 0 };
    events.push(event as ProgressEvent);
    return event;
  },
} as unknown as UseProgress;

beforeEach(() => {
  events.length = 0;
  push.mockReset();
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
  render(<SessionLoop progress={progress} minutes={10} isGuest={isGuest} />);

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
      ...Array.from({ length: TRIALS }, () => ["sound", expect.any(String) as string]),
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
