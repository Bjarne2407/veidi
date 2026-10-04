// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionController } from "@/client/session-controller";
import type { CardActivity } from "@/contracts/activity";
import { newSession } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { CardStep } from "./card-step";
import type { Run } from "./run";
import { SessionEnd } from "./session-end";

const lesson = CONTENT.units[0]?.lessons[0];
const item = lesson?.items[0];
if (!lesson || !item) throw new Error("no content");

function fakeRun(patch: Partial<SessionController>): Run {
  const controller = { progress: emptyState, events: () => [], ...patch } as SessionController;
  return { controller, refresh: vi.fn() };
}

const outcome = { result: "wrong", rating: 1, ms: 1, item } as const;
const activity = (mode: CardActivity["mode"]): CardActivity => ({
  kind: "card",
  id: item.id,
  mode,
  isExtra: false,
});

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

describe("I don't know on a card step", () => {
  it("shows the answer and records one wrong answer, nothing typed", () => {
    const dontKnow = vi.fn(() => outcome);
    const answerCard = vi.fn();
    const next = vi.fn();
    const run = fakeRun({ dontKnow, answerCard, next });
    render(<CardStep activity={activity("produce")} item={item} run={run} />);
    fireEvent.click(screen.getByRole("button", { name: "I don't know" }));
    expect(dontKnow).toHaveBeenCalledTimes(1);
    expect(answerCard).not.toHaveBeenCalled();
    expect(screen.getByText("Not quite. The answer is")).toBeTruthy();
    expect(screen.getByText(item.et)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(next).toHaveBeenCalledTimes(1);
  });
});

describe("Can't listen now", () => {
  it("on a dictation card opens the sheet, logs no answer, and Continue moves on", () => {
    const cantListen = vi.fn();
    const answerCard = vi.fn();
    const next = vi.fn();
    const run = fakeRun({ cantListen, answerCard, next });
    render(<CardStep activity={activity("dictate")} item={item} run={run} />);
    fireEvent.click(screen.getByRole("button", { name: "Can't listen now" }));
    expect(cantListen).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status", { name: "Listening is off" })).toBeTruthy();
    expect(next).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(next).toHaveBeenCalledTimes(1);
    expect(answerCard).not.toHaveBeenCalled();
  });

  it("on shadowing at the session end opens the sheet, and Continue goes on to the summary", () => {
    const session = { ...newSession(0, { kind: "lesson" }), lessons: [lesson.id] };
    const cantListen = vi.fn();
    const run = fakeRun({ session: () => session, cantListen });
    render(<SessionEnd run={run} onFinish={vi.fn()} onKeepGoing={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Can't listen now" }));
    expect(cantListen).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status", { name: "Listening is off" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
  });
});
