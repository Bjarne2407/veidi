// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CREDIT_TEXT, DISCLAIMER } from "@/components/footer/credit";

import { FirstVisit } from "./first-visit";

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

function setup() {
  const onStart = vi.fn();
  const onHaveProgress = vi.fn();
  render(<FirstVisit onStart={onStart} onHaveProgress={onHaveProgress} />);
  return { onStart, onHaveProgress };
}

describe("FirstVisit", () => {
  it("renders the welcome and the disclaimer", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Tere!" })).toBeTruthy();
    expect(screen.getByText(/That's hello in Estonian/)).toBeTruthy();
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
  });

  it("links Privacy and Impressum under the disclaimer, without the audio credit", () => {
    setup();
    expect(screen.getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/privacy");
    expect(screen.getByRole("link", { name: "Impressum" }).getAttribute("href")).toBe("/impressum");
    expect(screen.queryByText(CREDIT_TEXT)).toBeNull();
  });

  it("calls onStart when Start is pressed", () => {
    const { onStart, onHaveProgress } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onHaveProgress).not.toHaveBeenCalled();
  });

  it("calls onHaveProgress when I already have progress is pressed", () => {
    const { onStart, onHaveProgress } = setup();
    fireEvent.click(screen.getByRole("button", { name: "I already have progress" }));
    expect(onHaveProgress).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });

  it("tucks the floe 4px up under the penguin feet", () => {
    const { container } = render(<FirstVisit onStart={vi.fn()} onHaveProgress={vi.fn()} />);
    expect(container.querySelector("div.rounded-\\[50\\%\\]")?.className).toContain("-mt-1 ");
  });

  it("offers exactly one accent action, named Start", () => {
    const { container } = render(<FirstVisit onStart={vi.fn()} onHaveProgress={vi.fn()} />);
    const accent = container.querySelectorAll("button.bg-brand");
    expect(accent).toHaveLength(1);
    expect(accent[0]?.textContent).toBe("Start");
  });

  it("shows the error just above Start, inside the action block", () => {
    render(<FirstVisit onStart={vi.fn()} onHaveProgress={vi.fn()} error="Try again" />);
    const alert = screen.getByRole("alert");
    const start = screen.getByRole("button", { name: "Start" });
    expect(alert.textContent).toBe("Try again");
    expect(alert.parentElement).toBe(start.parentElement);
    expect(alert.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows no alert without an error", () => {
    setup();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("calls onTestOut from the link-styled button under the two actions", () => {
    const onStart = vi.fn();
    const onTestOut = vi.fn();
    render(<FirstVisit onStart={onStart} onHaveProgress={vi.fn()} onTestOut={onTestOut} />);
    expect(screen.getByText(/Already know some Estonian\?/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Test out of unit 1" }));
    expect(onTestOut).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });

  it("hides the test-out line without onTestOut", () => {
    setup();
    expect(screen.queryByRole("button", { name: "Test out of unit 1" })).toBeNull();
  });
});
