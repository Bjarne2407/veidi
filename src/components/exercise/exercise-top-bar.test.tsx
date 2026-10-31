// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SyncStateContext } from "@/components/home/sync-halted-line";

import { ExerciseTopBar } from "./exercise-top-bar";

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

function setup(
  props: {
    progress?: number;
    offline?: boolean;
    label?: string;
    count?: { done: number; of: number };
  } = {},
) {
  const onEnd = vi.fn();
  const onReport = vi.fn();
  render(
    <ExerciseTopBar progress={0.2} minutes={6} onEnd={onEnd} onReport={onReport} {...props} />,
  );
  return { onEnd, onReport };
}

describe("exercise top bar", () => {
  it("passes progress to the flower meter: 3 of 7 at three sevenths", () => {
    setup({ progress: 3 / 7 });
    const meter = screen.getByRole("progressbar");
    expect(meter.getAttribute("aria-label")).toBe("3 of 7 petals");
  });

  it("shows no petals at the start and all seven at the end", () => {
    setup({ progress: 0 });
    expect(screen.getByRole("progressbar").getAttribute("aria-label")).toBe("0 of 7 petals");
    cleanup();
    setup({ progress: 1 });
    expect(screen.getByRole("progressbar").getAttribute("aria-label")).toBe("7 of 7 petals");
  });

  it.each(["New lesson", "Review"])("names the session %s left of the meter", (label) => {
    setup({ label });
    const name = screen.getByText(label);
    const meter = screen.getByRole("progressbar");
    expect(name.compareDocumentPosition(meter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(name.compareDocumentPosition(screen.getByRole("button", { name: "End session" }))).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });

  it("shows a test's count right of its meter, in place of the bud", () => {
    setup({ label: "Unit 1 test", count: { done: 7, of: 20 } });
    const count = screen.getByText("7 of 20");
    const meter = screen.getByRole("progressbar");
    expect(meter.compareDocumentPosition(count) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Unit 1 test").compareDocumentPosition(meter)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(document.querySelector("svg[viewBox='0 0 40 40']")).toBeNull();
  });

  it("fills a test's meter by answers over the questions", () => {
    setup({ count: { done: 7, of: 20 } });
    const meter = screen.getByRole("progressbar");
    expect(meter.getAttribute("aria-valuenow")).toBe("7");
    expect(meter.getAttribute("aria-valuemax")).toBe("20");
    expect(meter.querySelector<HTMLElement>("[data-stem]")?.style.width).toBe("35%");
  });

  it("names no kind without a label", () => {
    setup();
    expect(screen.queryByText("New lesson")).toBeNull();
    expect(screen.queryByText("Review")).toBeNull();
  });

  it("shows the offline pill only when offline", () => {
    setup();
    expect(screen.queryByText("Offline")).toBeNull();
    cleanup();
    setup({ offline: true });
    const pill = screen.getByRole("status");
    expect(pill.getAttribute("role")).toBe("status");
    const note = "Your answers are kept on this device and sent when you're back online.";
    expect(pill.getAttribute("title")).toBe(note);
    const described = pill.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(described)?.textContent).toBe(note);
  });

  it("reports a mistake from the flag", () => {
    const { onReport } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Report a mistake" }));
    expect(onReport).toHaveBeenCalledOnce();
  });

  it("opens the leave sheet from the close button and ends the session from it", async () => {
    const { onEnd } = setup();
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    const dialog = await screen.findByRole("dialog", { name: "End the session?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "End session" }));
    expect(onEnd).toHaveBeenCalledOnce();
  });
});

describe("exercise top bar: the sync line", () => {
  it("shows the log-in line when the sync is halted", () => {
    render(
      <SyncStateContext value="halted">
        <ExerciseTopBar progress={0.2} minutes={6} onEnd={vi.fn()} onReport={vi.fn()} />
      </SyncStateContext>,
    );
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe(
      "/save?mode=login",
    );
  });

  it("shows no line otherwise", () => {
    setup();
    expect(screen.queryByText(/Not saved/)).toBeNull();
  });
});
