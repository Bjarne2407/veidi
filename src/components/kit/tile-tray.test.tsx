// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TileTray } from "./tile-tray";

function stubMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduce,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

beforeEach(() => {
  stubMotion(false);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Harness({
  words,
  disabled = false,
  state,
}: {
  words: string[];
  disabled?: boolean;
  state?: "correct" | "wrong";
}) {
  const [value, setValue] = useState<number[]>([]);
  return (
    <TileTray words={words} value={value} onChange={setValue} disabled={disabled} state={state} />
  );
}

const answer = () => screen.getByRole("group", { name: "Your sentence" });
const answerText = () =>
  within(answer())
    .queryAllByRole("button")
    .map((b) => b.textContent);
const bankTile = (name: string) => {
  const hit = screen.getAllByRole("button", { name }).filter((b) => !answer().contains(b));
  return hit[0]!;
};

describe("TileTray", () => {
  it("builds the answer in tap order and returns a tapped answer tile to the bank", () => {
    render(<Harness words={["A", "B", "C"]} />);
    fireEvent.click(bankTile("C"));
    fireEvent.click(bankTile("A"));
    fireEvent.click(bankTile("B"));
    expect(answerText()).toEqual(["C", "A", "B"]);

    fireEvent.click(within(answer()).getByRole("button", { name: "A" }));
    expect(answerText()).toEqual(["C", "B"]);
    // A is tappable in the bank again.
    fireEvent.click(bankTile("A"));
    expect(answerText()).toEqual(["C", "B", "A"]);
  });

  it("sets bank, placed and placeholder tiles at the 2xl size", () => {
    render(<Harness words={["A", "B"]} />);
    fireEvent.click(bankTile("A"));
    const bank = answer().nextElementSibling as HTMLElement;
    expect(within(answer()).getByRole("button", { name: "A" }).className).toContain("text-2xl");
    expect(within(bank).getByRole("button", { name: "B" }).className).toContain("text-2xl");
    expect(bank.children[0]?.className).toContain("text-2xl");
  });

  it("keeps an empty slot in the bank for a placed tile", () => {
    render(<Harness words={["A", "B", "C"]} />);
    const bank = answer().nextElementSibling as HTMLElement;
    expect(bank.children).toHaveLength(3);
    fireEvent.click(bankTile("B"));
    expect(bank.children).toHaveLength(3);
    expect(within(bank).queryAllByRole("button")).toHaveLength(2);
    expect(bank.children[1]?.textContent).toBe("B");
    expect(bank.children[1]?.tagName).toBe("SPAN");
  });

  it("tracks duplicate words by index", () => {
    render(<Harness words={["ja", "ja", "ei"]} />);
    fireEvent.click(screen.getAllByRole("button", { name: "ja" })[0]!);
    fireEvent.click(screen.getAllByRole("button", { name: "ja" }).at(-1)!);
    // Second "ja" placed too: one button left in the bank is "ei".
    expect(answerText()).toEqual(["ja", "ja"]);
    fireEvent.click(within(answer()).getAllByRole("button", { name: "ja" })[0]!);
    expect(answerText()).toEqual(["ja"]);
    expect(screen.getAllByRole("button", { name: "ja" })).toHaveLength(2);
  });

  it("ignores taps when disabled", () => {
    render(<Harness words={["A", "B"]} disabled />);
    fireEvent.click(bankTile("A"));
    expect(answerText()).toEqual([]);
  });

  it("does not take back a placed tile when disabled", () => {
    let latest: number[] = [];
    render(
      <TileTray
        words={["A", "B"]}
        value={[1, 0]}
        onChange={(v) => {
          latest = v;
        }}
        disabled
      />,
    );
    fireEvent.click(within(answer()).getByRole("button", { name: "B" }));
    expect(latest).toEqual([]);
    expect(answerText()).toEqual(["B", "A"]);
  });

  describe("focus", () => {
    const focused = () => document.activeElement?.textContent;

    it("moves to the next bank tile after placing a middle one", () => {
      render(<Harness words={["A", "B", "C"]} />);
      fireEvent.click(bankTile("B"));
      expect(focused()).toBe("C");
    });

    it("moves to the nearest earlier bank tile after placing the last one", () => {
      render(<Harness words={["A", "B", "C"]} />);
      fireEvent.click(bankTile("C"));
      expect(focused()).toBe("B");
    });

    it("moves to the last answer tile when the bank is empty", () => {
      render(<Harness words={["A", "B"]} />);
      fireEvent.click(bankTile("A"));
      fireEvent.click(bankTile("B"));
      expect(focused()).toBe("B");
      expect(answer().contains(document.activeElement)).toBe(true);
    });

    it("moves to the answer tile now in that position after removing one", () => {
      render(<Harness words={["A", "B", "C"]} />);
      fireEvent.click(bankTile("A"));
      fireEvent.click(bankTile("B"));
      fireEvent.click(bankTile("C"));
      fireEvent.click(within(answer()).getByRole("button", { name: "B" }));
      expect(focused()).toBe("C");
      fireEvent.click(within(answer()).getByRole("button", { name: "C" }));
      expect(focused()).toBe("A");
    });

    it("moves to the returned bank tile after removing the only answer tile", () => {
      render(<Harness words={["A", "B"]} />);
      fireEvent.click(bankTile("B"));
      fireEvent.click(within(answer()).getByRole("button", { name: "B" }));
      expect(focused()).toBe("B");
      expect(answer().contains(document.activeElement)).toBe(false);
    });
  });

  it("keeps the plain dashed box with no state", () => {
    render(<Harness words={["A"]} />);
    expect(answer().getAttribute("data-state")).toBeNull();
    expect(answer().classList.contains("border-brand")).toBe(false);
    expect(answer().classList.contains("border-wrong")).toBe(false);
    expect(answer().classList.contains("animate-nudge")).toBe(false);
  });

  it("turns the sentence box cornflower when correct, without a nudge", () => {
    render(<Harness words={["A"]} state="correct" />);
    expect(answer().getAttribute("data-state")).toBe("correct");
    expect(answer().classList.contains("border-brand")).toBe(true);
    expect(answer().classList.contains("animate-nudge")).toBe(false);
  });

  it("turns the sentence box red and nudges when wrong", () => {
    render(<Harness words={["A"]} state="wrong" />);
    expect(answer().getAttribute("data-state")).toBe("wrong");
    expect(answer().classList.contains("border-wrong")).toBe(true);
    expect(answer().classList.contains("animate-nudge")).toBe(true);
  });

  it("skips the nudge under reduced motion but keeps the red", () => {
    stubMotion(true);
    render(<Harness words={["A"]} state="wrong" />);
    expect(answer().classList.contains("border-wrong")).toBe(true);
    expect(answer().classList.contains("animate-nudge")).toBe(false);
  });
});
