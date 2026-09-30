// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StreakFlower } from "./streak-flower";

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

const count = (kind: string) => document.querySelectorAll(`[data-petal="${kind}"]`).length;

describe("StreakFlower", () => {
  it.each([
    [0, 0],
    [3, 3],
    [7, 7],
  ])("fills %i petals and leaves the rest empty", (filled, on) => {
    render(<StreakFlower filled={filled} />);
    expect(count("filled")).toBe(on);
    expect(count("empty")).toBe(7 - on);
    expect(screen.getByRole("img", { name: `${String(on)} of 7 petals` })).toBeTruthy();
  });

  it("clamps out-of-range values", () => {
    const { unmount } = render(<StreakFlower filled={12} />);
    expect(count("filled")).toBe(7);
    unmount();
    render(<StreakFlower filled={-2} />);
    expect(count("filled")).toBe(0);
    expect(count("empty")).toBe(7);
  });

  it("draws filled petals in brand and empty ones as an outline", () => {
    render(<StreakFlower filled={1} />);
    expect(document.querySelector('[data-petal="filled"]')?.getAttribute("class")).toContain(
      "fill-brand",
    );
    expect(document.querySelector('[data-petal="empty"]')?.getAttribute("class")).toContain(
      "stroke-rule",
    );
  });
});
