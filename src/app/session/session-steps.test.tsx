// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionController } from "@/client/session-controller";
import type { SoundActivity } from "@/contracts/activity";
import { newSession } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import { CONTENT, SOUND_NOTES } from "../_learner/content";
import type { Run } from "./run";
import { SessionEnd } from "./session-end";
import { SoundStep } from "./sound-step";
import { soundTrials, TRIALS } from "./sound-trials";

const TAG = "s:o-tilde";
const ACTIVITY: SoundActivity = {
  kind: "sound",
  tag: TAG,
  pairs: [
    {
      tag: TAG,
      words: [
        { et: "kõrv", en: "ear" },
        { et: "korv", en: "basket" },
      ],
    },
  ],
};

function fakeRun(patch: Partial<SessionController>): Run {
  const controller = { progress: emptyState, events: () => [], ...patch } as SessionController;
  return { controller, refresh: vi.fn() };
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

describe("sound step", () => {
  it("tells the learner the notes for the drill's tag, records each pick and completes after the last trial", () => {
    const pickSound = vi.fn();
    const completeSound = vi.fn();
    const run = fakeRun({ pickSound, completeSound });
    render(<SoundStep activity={ACTIVITY} run={run} />);
    const [first] = soundTrials(ACTIVITY.pairs);
    const target = first?.pair.words[first.target].et ?? "";
    fireEvent.click(screen.getByRole("button", { name: new RegExp(target) }));
    expect(screen.getByRole("status", { name: "Feedback" }).textContent).toContain(
      SOUND_NOTES[TAG]?.right,
    );
    expect(pickSound).toHaveBeenCalledWith(true);
    for (let i = 1; i < TRIALS; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      const trial = soundTrials(ACTIVITY.pairs)[i];
      const wrong = trial?.pair.words[trial.target === 0 ? 1 : 0].et ?? "";
      fireEvent.click(screen.getByRole("button", { name: new RegExp(wrong) }));
    }
    expect(completeSound).not.toHaveBeenCalled();
    expect(pickSound).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(completeSound).toHaveBeenCalledTimes(1);
  });
});

describe("session end", () => {
  it("shadows the lesson's lines, then shows the summary with a way on", () => {
    const lesson = CONTENT.units[0]?.lessons[0];
    if (!lesson) throw new Error("no lesson");
    const session = { ...newSession(0, { kind: "lesson" }), lessons: [lesson.id] };
    const onFinish = vi.fn();
    const run = fakeRun({ session: () => session });
    render(<SessionEnd run={run} onFinish={onFinish} onKeepGoing={vi.fn()} />);
    const lines = lesson.shadow.slice(0, 2);
    for (const line of lines) {
      expect(screen.getByText(line)).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
    }
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("goes straight to the summary when there is nothing to shadow", () => {
    const run = fakeRun({ session: () => newSession(0, { kind: "lesson" }) });
    render(<SessionEnd run={run} onFinish={vi.fn()} onKeepGoing={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
  });
});
