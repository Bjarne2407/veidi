// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Item } from "@/contracts/content";

import { TestResult, type TestResultProps } from "./test-result";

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

const phrase = (n: number): Item => ({
  id: `p${String(n)}`,
  et: `Eesti ${String(n)}`,
  en: `English ${String(n)}`,
  tags: [],
  words: [],
});

function setup(props: Partial<TestResultProps> = {}) {
  const onHome = vi.fn();
  const onNext = vi.fn();
  render(
    <TestResult
      mode="gate"
      unit={1}
      passed
      score={18}
      of={20}
      missed={[phrase(1), phrase(2)]}
      opens={2}
      next={{ label: "Start unit 2", onClick: onNext }}
      audio={{}}
      onHome={onHome}
      {...props}
    />,
  );
  return { onHome, onNext };
}

describe("a passed gate test", () => {
  it("says Passed with the score, the unit it opened and its missed phrases", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Passed" })).toBeTruthy();
    expect(screen.getByText("18 of 20")).toBeTruthy();
    expect(screen.getByText("Unit 2 is open.")).toBeTruthy();
    expect(screen.getByText("These two come back in your reviews")).toBeTruthy();
    expect(
      within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem"),
    ).toHaveLength(2);
  });

  it("has Home and Start unit 2 as buttons", () => {
    const { onHome, onNext } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    fireEvent.click(screen.getByRole("button", { name: "Start unit 2" }));
    expect(onHome).toHaveBeenCalledOnce();
    expect(onNext).toHaveBeenCalledOnce();
  });

  it("leaves out the next unit's line and button for the last unit", () => {
    setup({ opens: null, next: undefined });
    expect(screen.queryByText(/is open\./)).toBeNull();
    expect(screen.queryByRole("button", { name: /Start unit/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Home" })).toBeTruthy();
  });

  it("lists no missed phrases when none were missed", () => {
    setup({ missed: [] });
    expect(screen.queryByRole("list", { name: "Phrases" })).toBeNull();
  });
});

describe("a failed gate test", () => {
  it("says Not yet, the pass mark, when it is back, and only Home", () => {
    setup({ passed: false, score: 13, opens: null, next: undefined });
    expect(screen.getByRole("heading", { level: 1, name: "Not yet" })).toBeTruthy();
    expect(screen.getByText("13 of 20").parentElement?.textContent).toBe("13 of 20, and 16 pass");
    expect(
      screen.getByText(
        "The phrases you missed come back in your reviews. You can take the test again tomorrow.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Home" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^(Home|Start|Test out)/ })).toHaveLength(1);
  });

  it("lists the first 3 missed phrases and says how many more are below", () => {
    setup({
      passed: false,
      score: 13,
      missed: Array.from({ length: 7 }, (_, i) => phrase(i + 1)),
    });
    expect(screen.getByText("Missed (4 more below)")).toBeTruthy();
    const first = within(screen.getByTestId("first-screen")).getAllByRole("listitem");
    const below = within(screen.getByTestId("below-the-fold")).getAllByRole("listitem");
    expect(first).toHaveLength(3);
    expect(first[0]?.textContent).toContain("Eesti 1");
    expect(below).toHaveLength(4);
    expect(below[0]?.textContent).toContain("Eesti 4");
  });

  it("keeps phrases 4 and up in a separate list after the first screen", () => {
    setup({ missed: Array.from({ length: 5 }, (_, i) => phrase(i + 1)) });
    const first = screen.getByTestId("first-screen");
    const below = screen.getByTestId("below-the-fold");
    expect(
      within(first)
        .getAllByRole("listitem")
        .map((r) => r.textContent),
    ).toEqual([
      expect.stringContaining("Eesti 1"),
      expect.stringContaining("Eesti 2"),
      expect.stringContaining("Eesti 3"),
    ]);
    expect(within(below).getAllByRole("listitem")).toHaveLength(2);
    expect(first.contains(below)).toBe(false);
    expect(first.compareDocumentPosition(below) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("says no more below for exactly 3", () => {
    setup({ passed: false, score: 13, missed: [phrase(1), phrase(2), phrase(3)] });
    expect(screen.getByText("Missed")).toBeTruthy();
    expect(screen.queryByText(/more below/)).toBeNull();
    expect(screen.queryByTestId("below-the-fold")).toBeNull();
  });
});

describe("scores with a typo", () => {
  it("shows halves", () => {
    setup({ score: 17.5 });
    expect(screen.getByText("17.5 of 20")).toBeTruthy();
  });
});

describe("a passed test-out", () => {
  const onOut = vi.fn();
  const out = {
    mode: "out",
    unit: 4,
    score: 19,
    saved: 39,
    opens: null,
    missed: [phrase(1)],
    next: { label: "Test out of unit 5", onClick: onOut },
  } as const;

  it("says the unit is done, how many phrases are saved and when they come back", () => {
    setup(out);
    expect(screen.getByRole("heading", { level: 1, name: "Unit 4 done" })).toBeTruthy();
    expect(
      screen.getByText(
        "All 39 phrases of unit 4 are saved. You will see them again in about a week, and the one you missed tomorrow.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Comes back tomorrow")).toBeTruthy();
  });

  it("offers Test out of unit 5 while that test-out is open", () => {
    setup(out);
    fireEvent.click(screen.getByRole("button", { name: "Test out of unit 5" }));
    expect(onOut).toHaveBeenCalledOnce();
  });

  it("offers only Home when the next test-out is not open", () => {
    setup({ ...out, next: undefined });
    expect(screen.queryByRole("button", { name: /Test out of/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Home" })).toBeTruthy();
  });

  it("leaves out the missed-tomorrow words when nothing was missed", () => {
    setup({ ...out, missed: [] });
    expect(
      screen.getByText(
        "All 39 phrases of unit 4 are saved. You will see them again in about a week.",
      ),
    ).toBeTruthy();
  });
});

describe("a failed test-out", () => {
  it("says nothing is saved, with only Home and no missed list", () => {
    setup({
      mode: "out",
      unit: 4,
      passed: false,
      score: 11,
      missed: [phrase(1), phrase(2)],
      opens: null,
      next: undefined,
    });
    expect(screen.getByRole("heading", { level: 1, name: "Not yet" })).toBeTruthy();
    expect(screen.getByText("11 of 20").parentElement?.textContent).toBe("11 of 20, and 16 pass");
    expect(
      screen.getByText(
        "Nothing is saved. Unit 4 starts with its first lesson, and you can test out again tomorrow.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Phrases" })).toBeNull();
  });
});
