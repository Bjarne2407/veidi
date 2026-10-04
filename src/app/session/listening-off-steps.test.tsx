// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_DEVICE_SETTINGS, type DeviceSettings } from "@/client/device-settings";
import type { SessionController } from "@/client/session-controller";
import type { CardActivity, DialogueActivity, SoundActivity } from "@/contracts/activity";
import { newSession } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import { CONTENT, DIALOGUE_AUDIO } from "../_learner/content";
import { CardStep } from "./card-step";
import { DialogueStep } from "./dialogue-step";
import type { Run } from "./run";
import { SessionEnd } from "./session-end";
import { SoundStep } from "./sound-step";

const device = vi.hoisted(() => ({ settings: undefined as DeviceSettings | undefined }));
vi.mock("@/client/use-device-settings", () => ({
  useDeviceSettings: () => ({ settings: device.settings, update: vi.fn() }),
}));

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

const TAG = "s:o-tilde";
const SOUND: SoundActivity = {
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

const unit = CONTENT.units.find((u) => u.dialogue && DIALOGUE_AUDIO[u.dialogue.id]?.length);
if (!unit?.dialogue) throw new Error("no dialogue with audio in the content");
const DIALOGUE: DialogueActivity = { kind: "dialogue", unit: unit.unit, dialogue: unit.dialogue };

let play: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  device.settings = DEFAULT_DEVICE_SETTINGS;
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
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

  it("on a dictation card locks the card: typing and Enter record no answer", () => {
    const answerCard = vi.fn();
    const run = fakeRun({ cantListen: vi.fn(), answerCard, next: vi.fn() });
    render(<CardStep activity={activity("dictate")} item={item} run={run} />);
    fireEvent.click(screen.getByRole("button", { name: "Can't listen now" }));
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: item.et } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(answerCard).not.toHaveBeenCalled();
    expect(screen.queryByText("Not quite. The answer is")).toBeNull();
  });

  it("on a card puts the exercise out of reach while the sheet is open", () => {
    const run = fakeRun({ cantListen: vi.fn() });
    render(<CardStep activity={activity("dictate")} item={item} run={run} />);
    const box = screen.getByRole("textbox");
    expect(box.closest("[inert]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Can't listen now" }));
    expect(box.closest("[inert]")).not.toBeNull();
  });

  it("on the sound drill puts the options out of reach, and Continue moves on, recording nothing", () => {
    const cantListen = vi.fn();
    const pickSound = vi.fn();
    const next = vi.fn();
    const run = fakeRun({ cantListen, pickSound, next });
    render(<SoundStep activity={SOUND} run={run} />);
    const option = screen.getAllByRole("button", { name: /kõrv|korv/ })[0];
    expect(option?.closest("[inert]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Can't listen now" }));
    expect(screen.getByRole("status", { name: "Listening is off" })).toBeTruthy();
    expect(option?.closest("[inert]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(next).toHaveBeenCalledTimes(1);
    expect(pickSound).not.toHaveBeenCalled();
  });

  it("on the listening quiz puts it out of reach, and Continue moves on, recording nothing", () => {
    const cantListen = vi.fn();
    const completeDialogue = vi.fn();
    const next = vi.fn();
    const run = fakeRun({ cantListen, completeDialogue, next });
    render(<DialogueStep activity={DIALOGUE} run={run} />);
    const start = screen.getByRole("button", { name: "To the questions" });
    expect(start.closest("[inert]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Can't listen now" }));
    expect(screen.getByRole("status", { name: "Listening is off" })).toBeTruthy();
    expect(start.closest("[inert]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(next).toHaveBeenCalledTimes(1);
    expect(completeDialogue).not.toHaveBeenCalled();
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

describe("a round without listening", () => {
  const off = { ...DEFAULT_DEVICE_SETTINGS, autoPlay: true, listening: false };

  it("ends on the summary: no shadowing card and no Can't listen now", () => {
    const session = {
      ...newSession(0, { kind: "lesson" }, { listening: false }),
      lessons: [lesson.id],
    };
    const run = fakeRun({ session: () => session });
    render(<SessionEnd run={run} onFinish={vi.fn()} onKeepGoing={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Can't listen now" })).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "Homseni!" }) ?? screen.queryByText(/You can now say/),
    ).toBeTruthy();
  });

  it("plays nothing on the listening quiz even with auto-play on", () => {
    device.settings = off;
    render(<DialogueStep activity={DIALOGUE} run={fakeRun({})} />);
    expect(play).not.toHaveBeenCalled();
  });

  it("plays the conversation on the listening quiz when listening is on", () => {
    device.settings = { ...off, listening: true };
    render(<DialogueStep activity={DIALOGUE} run={fakeRun({})} />);
    expect(play).toHaveBeenCalled();
  });
});
