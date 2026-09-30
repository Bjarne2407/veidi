// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { poseFor } from "./penguin-pose";
import { PromptPanel } from "./prompt-panel";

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

function poseShown(state?: "correct" | "almost" | "wrong") {
  const { container } = render(
    <PromptPanel label="Build it in Estonian" state={state}>
      I don&apos;t understand.
    </PromptPanel>,
  );
  return container.querySelector("svg[data-pose]")?.getAttribute("data-pose");
}

describe("prompt panel penguin", () => {
  it("is neutral before a result", () => {
    expect(poseShown()).toBe("neutral");
  });

  it("is happy when the answer is right", () => {
    expect(poseShown("correct")).toBe("happy");
  });

  it("encourages on a typo", () => {
    expect(poseShown("almost")).toBe("encourage");
  });

  it("covers its eyes when the answer is wrong", () => {
    expect(poseShown("wrong")).toBe("cover");
  });

  it("maps every result to one pose in one place", () => {
    expect([undefined, "correct", "almost", "wrong"].map((s) => poseFor(s as never))).toEqual([
      "neutral",
      "happy",
      "encourage",
      "cover",
    ]);
  });
});
