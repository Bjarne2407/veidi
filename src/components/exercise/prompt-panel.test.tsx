// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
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

describe("prompt panel layout", () => {
  const panel = (container: HTMLElement) => container.querySelector<HTMLElement>(".bg-paper-2")!;
  const label = () => screen.getByText("Write what you hear");

  it("is the tall centred panel by default", () => {
    const { container } = render(<PromptPanel label="Write what you hear">x</PromptPanel>);
    expect(panel(container).className).toContain("text-center");
    expect(panel(container).className).not.toContain("flex");
    expect(label().className).toContain("text-sm");
    expect(label().className).toContain("mt-3");
  });

  it("is one row with a bold label when compact", () => {
    const { container } = render(
      <PromptPanel label="Write what you hear" compact>
        x
      </PromptPanel>,
    );
    expect(panel(container).className).toContain("flex items-center gap-3 p-4 text-left");
    expect(panel(container).className).not.toContain("text-center");
    expect(label().className).toContain("font-semibold");
    expect(label().className).toContain("flex-1");
    expect(label().className).not.toContain("text-sm");
  });
});
