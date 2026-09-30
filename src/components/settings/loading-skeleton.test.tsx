// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LoadingSkeleton } from "./loading-skeleton";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LoadingSkeleton", () => {
  it("is absent before 300 ms and present after", () => {
    render(<LoadingSkeleton />);
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    const busy = screen.getByRole("status", { name: "Loading" });
    expect(busy.getAttribute("aria-busy")).toBe("true");
  });

  it("uses the delay it is given", () => {
    render(<LoadingSkeleton delayMs={0} />);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  });
});
