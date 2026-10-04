// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { testIntroHref as homeHref } from "@/components/home/home";

import { TestIntro, testIntroHref } from "./test-intro";

afterEach(cleanup);

// The intro's text is split by bold runs: match the paragraph by its whole text.
const para = (text: string) => (_: string, el: Element | null) =>
  el?.tagName === "P" && el.textContent === text;

function setup(props: Partial<React.ComponentProps<typeof TestIntro>> = {}) {
  const onBack = vi.fn();
  const onStart = vi.fn();
  render(
    <TestIntro
      unit={1}
      title="Hello and how Estonian sounds"
      mode="gate"
      hasNext
      onBack={onBack}
      onStart={onStart}
      {...props}
    />,
  );
  return { onBack, onStart };
}

describe("the gate test intro", () => {
  it("shows the unit test kicker, the unit's title and what passes", () => {
    setup();
    expect(screen.getByText("Unit 1 test")).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 1, name: "Hello and how Estonian sounds" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        para("20 phrases from this unit, typed. Get 16 right to open unit 2. A typo counts half."),
      ),
    ).toBeTruthy();
  });

  it("starts the test from Start the test", () => {
    const { onStart } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Start the test" }));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it("sends the back icon home when the learner came from home", () => {
    const { onBack } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("says to pass, not to open a unit, for the last unit", () => {
    setup({ hasNext: false });
    expect(
      screen.getByText(
        para("20 phrases from this unit, typed. Get 16 right to pass. A typo counts half."),
      ),
    ).toBeTruthy();
  });
});

describe("the test-out intro", () => {
  it("shows the Test out kicker and the unit's title", () => {
    setup({ unit: 4, mode: "out", title: "What I do every day", from: "progress" });
    expect(screen.getByText("Test out")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "What I do every day" })).toBeTruthy();
    expect(screen.getByText(/^Already know unit 4\?/).textContent).toBe(
      "Already know unit 4? Answer 20 phrases, typed. With 16 right the whole unit is saved as known and you skip its lessons.",
    );
  });

  it("labels the back icon Progress when the learner came from Progress", () => {
    const { onBack } = setup({ mode: "out", from: "progress" });
    expect(screen.queryByRole("button", { name: "Home" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Progress" }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});

describe("the intro's address", () => {
  it("is the session route with intro=1, and from only when given", () => {
    expect(testIntroHref(2, "gate")).toBe("/session?kind=test&unit=2&mode=gate&intro=1");
    expect(testIntroHref(3, "out", "progress")).toBe(
      "/session?kind=test&unit=3&mode=out&intro=1&from=progress",
    );
  });

  it("is the address home links to for a gate test", () => {
    expect(homeHref(2)).toBe(testIntroHref(2, "gate"));
  });
});
