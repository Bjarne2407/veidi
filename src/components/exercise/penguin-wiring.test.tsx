// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PenguinProps } from "@/components/kit/penguin";

import { TILES_FIXTURE, TYPING_FIXTURE } from "./__fixtures__/lesson";
import { TypingCard } from "./typing-card";
import { WordTilesCard } from "./word-tiles-card";

const seen = vi.hoisted(() => ({ props: [] as PenguinProps[] }));
vi.mock("@/components/kit/penguin", () => ({
  Penguin: (props: PenguinProps) => {
    seen.props.push(props);
    return null;
  },
}));

beforeEach(() => {
  seen.props.length = 0;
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

const last = () => seen.props.at(-1);

describe("penguin wiring", () => {
  it("glances at the sentence line with a new request each time a tile is placed", () => {
    render(
      <WordTilesCard
        prompt={TILES_FIXTURE.prompt}
        words={[...TILES_FIXTURE.words]}
        onAnswer={vi.fn()}
        onContinue={vi.fn()}
      />,
    );
    expect(last()?.glance).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Ma" }));
    const first = last()?.glance;
    expect(first?.target).toBe(screen.getByRole("group", { name: "Your sentence" }));
    fireEvent.click(screen.getByRole("button", { name: "ei" }));
    expect(last()?.glance).not.toBe(first);
    expect(last()?.glance?.target).toBe(first?.target);
  });

  it("gives the typing penguin the answer box to follow", () => {
    render(<TypingCard prompt={TYPING_FIXTURE.prompt} onAnswer={vi.fn()} onContinue={vi.fn()} />);
    const box = screen.getByRole("textbox", { name: "Your answer" });
    expect(last()?.caretRef?.current).toBe(box);
  });
});
