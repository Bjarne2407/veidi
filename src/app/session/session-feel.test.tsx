// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { kannel } from "@/client/sound";
import type { UseProgress } from "@/client/use-progress";
import type { PenguinProps } from "@/components/kit/penguin";
import type * as Grading from "@/domain/grading";
import { emptyState } from "@/domain/reducer";

import { practiseLesson } from "./lesson-intro.fixtures";
import { SessionLoop } from "./session-loop";

const seen = vi.hoisted(() => ({ props: [] as PenguinProps[] }));
vi.mock("@/components/kit/penguin", () => ({
  Penguin: (props: PenguinProps) => {
    seen.props.push(props);
    return null;
  },
}));
// Whatever the learner builds, it grades as wrong: lesson 1's first card may be one word.
vi.mock("@/domain/grading", async (importOriginal) => ({
  ...(await importOriginal<typeof Grading>()),
  grade: () => "wrong",
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "test-commit" } }));

const progress = {
  state: emptyState(),
  isLoaded: true,
  record: (input: object) => ({ ...input, id: "e", at: Date.now(), offsetMin: 0 }),
} as unknown as UseProgress;

beforeEach(() => {
  seen.props.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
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
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function answerWrongly() {
  practiseLesson();
  // The lesson's sound drill comes first: pick the first word each trial and go on.
  while (screen.queryByText("Which word did you hear?")) {
    fireEvent.keyDown(screen.getByText("Which word did you hear?"), { key: "1" });
    const sheet = screen.getByRole("status", { name: "Feedback" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Continue" }));
  }
  const bank = document.querySelector('[data-tile^="bank-"]');
  if (!bank) throw new Error("no tile");
  fireEvent.click(bank);
  fireEvent.click(screen.getByRole("button", { name: "Check" }));
}

describe("session feel", () => {
  it("covers the penguin's eyes after a wrong answer", () => {
    render(<SessionLoop progress={progress} kind={{ kind: "lesson" }} isGuest={false} />);
    answerWrongly();
    expect(seen.props.at(-1)?.pose).toBe("cover");
  });

  it("plays the low note for a wrong answer and starts the run over", () => {
    const play = vi.spyOn(kannel, "playAnswer");
    render(<SessionLoop progress={progress} kind={{ kind: "lesson" }} isGuest={false} />);
    answerWrongly();
    expect(play).toHaveBeenCalledWith("wrong");
  });

  it("keeps a lesson's meter empty while its cards are answered wrong, whatever the time", () => {
    render(<SessionLoop progress={progress} kind={{ kind: "lesson" }} isGuest={false} />);
    const meter = () => screen.getByRole("progressbar").getAttribute("aria-valuenow");
    expect(meter()).toBe("0");
    answerWrongly();
    vi.setSystemTime(Date.now() + 2 * 60_000);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Continue" }));
    expect(meter()).toBe("0");
  });
});
