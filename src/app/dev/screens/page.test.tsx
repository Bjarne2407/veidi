// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ScreensPage, { metadata } from "./page";

const env = vi.hoisted(() => ({ DEPLOY_ENV: "local" }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/server/env", () => ({ env }));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  env.DEPLOY_ENV = "local";
});

const CARD_STATES = ["empty", "typing", "correct", "almost", "wrong"];
const SCREENS = [
  "lesson-intro",
  "lesson-intro-no-sound",
  "lesson-intro-cards",
  "lesson-intro-wide-table",
  "lesson-group",
  "can-now-say",
  "home-both",
  "home-review",
  "home-lesson",
  "home-done",
  "progress-lessons",
  "lesson-page",
  "word-tiles-empty",
  "word-tiles-building",
  "word-tiles-correct",
  "word-tiles-wrong",
  ...["typing", "cloze", "dictation"].flatMap((card) => CARD_STATES.map((s) => `${card}-${s}`)),
  "sound-drill-before",
  "sound-drill-right",
  "sound-drill-wrong",
  "dialogue",
  "dialogue-no-english",
  "dialogue-speaking",
  "top-bar",
  "top-bar-offline",
  "home-sync-halted",
  "session-sync-halted",
  "leave-session",
  "card-dont-know",
  "card-dont-know-answer",
  "listening-off-sheet",
  "settings-listening-off",
  "home-test",
  "home-test-tomorrow",
  "test-intro",
  "test-question",
  "result-pass",
  "result-fail",
  "result-out-pass",
  "result-out-fail",
  "progress-tests",
  "first-visit-test-out",
];

describe("dev screens page", () => {
  it("is not found in production", async () => {
    env.DEPLOY_ENV = "production";
    await expect(ScreensPage()).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });

  it("renders outside production", async () => {
    await expect(ScreensPage()).resolves.toBeTruthy();
  });

  it("shows every screen state in a light and a dark wrapper", async () => {
    const { container } = render(await ScreensPage());
    for (const id of SCREENS) {
      const section = container.querySelector(`section[data-screen="${id}"]`);
      expect(section, id).not.toBeNull();
      expect(section?.querySelector('[data-theme="light"]'), `${id} light`).not.toBeNull();
      expect(section?.querySelector('[data-theme="dark"]'), `${id} dark`).not.toBeNull();
    }
    expect(container.querySelectorAll("section[data-screen]")).toHaveLength(SCREENS.length);
  });

  it("asks search engines to stay away", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
