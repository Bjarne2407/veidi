// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FlowerMeter } from "./flower-meter";

function mockMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduce,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const open = () => document.querySelectorAll('[data-petal="filled"]').length;
const blooming = () =>
  [...document.querySelectorAll("[data-petal]")].flatMap((el, i) =>
    el.hasAttribute("data-bloom") ? [i] : [],
  );

describe("FlowerMeter", () => {
  it.each([
    [0, 0],
    [3 / 7, 3],
    [1, 7],
    [-0.5, 0],
    [2, 7],
  ])("opens the right petals at progress %f", (progress, expected) => {
    mockMotion(false);
    render(<FlowerMeter progress={progress} />);
    expect(open()).toBe(expected);
  });

  it("sets the stem width and aria value from the clamped progress", () => {
    mockMotion(false);
    const { rerender } = render(<FlowerMeter progress={0.5} />);
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("0.5");
    expect(bar.getAttribute("aria-label")).toBe("3 of 7 petals");
    expect(document.querySelector<HTMLElement>("[data-stem]")?.style.width).toBe("50%");
    rerender(<FlowerMeter progress={4} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
  });

  it("takes the full available width up to 640 px, even outside a flex row", () => {
    mockMotion(false);
    render(<FlowerMeter progress={0} />);
    const cls = screen.getByRole("progressbar").className;
    expect(cls).toContain("w-full");
    expect(cls).toContain("max-w-160");
  });

  it("does not bloom on first render", () => {
    mockMotion(false);
    render(<FlowerMeter progress={3 / 7} />);
    expect(blooming()).toEqual([]);
  });

  it("blooms only the third petal when progress rises from 2/7 to 3/7", () => {
    mockMotion(false);
    const { rerender } = render(<FlowerMeter progress={2 / 7} />);
    act(() => {
      rerender(<FlowerMeter progress={3 / 7} />);
    });
    expect(open()).toBe(3);
    expect(blooming()).toEqual([2]);
  });

  it("stops blooming when progress falls", () => {
    mockMotion(false);
    const { rerender } = render(<FlowerMeter progress={3 / 7} />);
    rerender(<FlowerMeter progress={2 / 7} />);
    expect(blooming()).toEqual([]);
  });

  it("does not bloom under reduced motion", () => {
    mockMotion(true);
    const { rerender } = render(<FlowerMeter progress={2 / 7} />);
    rerender(<FlowerMeter progress={3 / 7} />);
    expect(open()).toBe(3);
    expect(blooming()).toEqual([]);
  });
});

describe("FlowerMeter bud", () => {
  it("hands its bud svg to budRef so the summary can fly from it", () => {
    mockMotion(false);
    const budRef = vi.fn();
    const { container } = render(<FlowerMeter progress={0.5} budRef={budRef} />);
    const bud = container.querySelector("svg");
    expect(bud).not.toBeNull();
    expect(budRef).toHaveBeenCalledWith(bud);
  });
});
