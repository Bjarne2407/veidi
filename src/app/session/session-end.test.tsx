// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionController } from "@/client/session-controller";
import { eventSchema, type UnitTestEvent } from "@/contracts/events";
import { newSession } from "@/domain/planner";
import { emptyState, replay } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import type { Run } from "./run";
import { SessionEnd } from "./session-end";

const live = (unit: number) =>
  (CONTENT.units.find((u) => u.unit === unit)?.lessons ?? []).flatMap((l) =>
    l.items.filter((i) => !i.removed).map((i) => i.id),
  );

// 16 of unit 1, one missed, and 4 of unit 2, two missed: 15 of 16, not 17 of 20.
const asked = [...live(1).slice(0, 16), ...live(2).slice(0, 4)];
const MIXED = eventSchema.parse({
  id: "01900000-0000-7000-8000-000000000001",
  at: 1_759_300_000_000,
  offsetMin: 0,
  kind: "test",
  ref: "unit",
  data: { unit: 1, mode: "gate", asked, almost: [], missed: [asked[0], asked[16], asked[17]] },
}) as UnitTestEvent;

function fakeRun(event: UnitTestEvent): Run {
  const session = newSession(0, { kind: "test", unit: 1, mode: "gate" }, { listening: false });
  const controller = {
    progress: emptyState,
    events: () => [event],
    session: () => session,
  } as unknown as SessionController;
  return { controller, refresh: vi.fn() };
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
});

describe("a unit test's result", () => {
  it("shows the score the reducer keeps, counting only the unit's own phrases", () => {
    expect(live(1).length).toBeGreaterThanOrEqual(16);
    expect(replay([MIXED], CONTENT).tests["1"]!.passed).toBe(false);
    render(
      <SessionEnd
        run={fakeRun(MIXED)}
        onFinish={vi.fn()}
        test={{ onStartLesson: vi.fn(), onTestOut: vi.fn() }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Not yet" })).toBeTruthy();
    expect(screen.getByText("15 of 16")).toBeTruthy();
  });
});
