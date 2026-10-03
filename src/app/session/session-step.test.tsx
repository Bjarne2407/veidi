// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionController } from "@/client/session-controller";
import type { SoundActivity } from "@/contracts/activity";
import { emptyState } from "@/domain/reducer";

import type { Run } from "./run";
import { SessionStep } from "./session-step";

const ACTIVITY: SoundActivity = {
  kind: "sound",
  tag: "s:o-tilde",
  pairs: [
    {
      tag: "s:o-tilde",
      words: [
        { et: "kõrv", en: "ear" },
        { et: "korv", en: "basket" },
      ],
    },
  ],
};

const run: Run = {
  controller: { progress: emptyState, events: () => [] } as unknown as SessionController,
  refresh: vi.fn(),
};

function setOnline(value: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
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

const setup = () =>
  render(
    <SessionStep
      activity={ACTIVITY}
      item={undefined}
      run={run}
      label="Review"
      minutes={2}
      progress={0.3}
      onEnd={vi.fn()}
    />,
  );

describe("offline pill in the session top bar", () => {
  it("is absent while online", () => {
    setOnline(true);
    setup();
    expect(screen.queryByText("Offline")).toBeNull();
  });

  it("shows when the browser starts offline and follows the online and offline events", () => {
    setOnline(false);
    setup();
    expect(screen.getByText("Offline", { exact: false })).toBeTruthy();
    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.queryByText("Offline", { exact: false })).toBeNull();
    setOnline(false);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByText("Offline", { exact: false })).toBeTruthy();
  });
});
