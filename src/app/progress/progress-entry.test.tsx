// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { useProgress } from "@/client/use-progress";
import { eventSchema } from "@/contracts/events";
import { emptyState, replay } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { ProgressEntry } from "./progress-entry";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/progress",
}));
vi.mock("@/client/use-progress", () => ({ useProgress: vi.fn() }));
vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));

const FIRST = CONTENT.units[0]?.lessons[0];

function stamp(input: object, at: number, n: number) {
  return eventSchema.parse({
    ...input,
    id: `019a0000-0000-7000-8000-${String(n).padStart(12, "0")}`,
    at,
    offsetMin: 0,
  });
}

function session(isSignedIn: boolean) {
  vi.mocked(authClient.useSession).mockReturnValue({
    data: isSignedIn ? { user: { id: "u1", isAnonymous: false } } : null,
    isPending: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
}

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
  vi.clearAllMocks();
});

describe("progress route", () => {
  it("shows the learner's real streak and phrase count", () => {
    const now = Date.now();
    const state = replay(
      [
        stamp({ kind: "lesson", ref: FIRST?.id, data: {} }, now, 1),
        stamp({ kind: "time", ref: "session", data: { ms: 300_000 } }, now, 2),
        stamp({ kind: "time", ref: "session", data: { ms: 300_000 } }, now - 86_400_000, 3),
      ],
      CONTENT,
    );
    vi.mocked(useProgress).mockReturnValue({ state, isLoaded: true } as ReturnType<
      typeof useProgress
    >);
    session(true);
    render(<ProgressEntry />);
    expect(screen.getByText("2-day streak")).toBeTruthy();
    const live = FIRST?.items.filter((i) => !i.removed).length ?? -1;
    expect(screen.getByText(String(live)).nextSibling?.textContent).toBe("phrases learned");
    expect(screen.getByText(CONTENT.units[0]?.title ?? "")).toBeTruthy();
  });

  it("shows a passed unit's score from its last passed test", () => {
    const now = Date.now();
    const unit = CONTENT.units[0];
    const asked = (unit?.lessons ?? [])
      .flatMap((l) => l.items.filter((i) => !i.removed).map((i) => i.id))
      .slice(0, 20);
    const lessons = (unit?.lessons ?? []).map((l, n) =>
      stamp({ kind: "lesson", ref: l.id, data: {} }, now - 3_600_000, n + 1),
    );
    const test = stamp(
      {
        kind: "test",
        ref: "unit",
        data: { unit: 1, mode: "gate", asked, almost: [], missed: asked.slice(0, 2) },
      },
      now,
      99,
    );
    if (test.kind !== "test") throw new Error("not a test event");
    vi.mocked(useProgress).mockReturnValue({
      state: replay([...lessons, test], CONTENT),
      isLoaded: true,
      isServerLoaded: true,
      status: { state: "idle", pending: 0 },
      testEvents: [test],
      record: vi.fn(),
    });
    session(true);
    render(<ProgressEntry />);
    expect(screen.getByText("Passed, 18 of 20")).toBeTruthy();
  });

  it("sends a signed-out visitor home", () => {
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: true,
    } as ReturnType<typeof useProgress>);
    session(false);
    render(<ProgressEntry />);
    expect(replace).toHaveBeenCalledWith("/");
  });
});
