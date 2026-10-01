// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Penguin } from "./penguin";

function mockMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: reduce && query.includes("prefers-reduced-motion"),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  mockMotion(false);
  vi.spyOn(Math, "random").mockReturnValue(0.9); // no blinks
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const svg = () => document.querySelector("svg")!;

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("tap", () => {
  const words = [
    { et: "Tere!", en: "Hello!" },
    { et: "Aitäh!", en: "Thank you!" },
  ];
  const tapPenguin = () => fireEvent.click(screen.getByRole("button", { name: "Penguin" }));
  const wrapper = () => svg().parentElement!.parentElement!;

  it("shows a bubble with the Estonian word and its English, cycling, for 2 s", () => {
    const onTap = vi.fn();
    render(<Penguin pose="neutral" size={96} alive words={words} onTap={onTap} />);
    tapPenguin();
    expect(screen.getByRole("status").textContent).toBe("Tere!Hello!");
    expect(onTap).toHaveBeenCalledWith(words[0]);
    advance(1999);
    expect(screen.getByRole("status").textContent).not.toBe("");
    advance(1);
    expect(screen.getByRole("status").textContent).toBe("");
    tapPenguin();
    expect(screen.getByRole("status").textContent).toBe("Aitäh!Thank you!");
  });

  it("lets the bubble wrap at the screen edge instead of staying on one line", () => {
    render(<Penguin pose="neutral" size={96} alive words={words} />);
    tapPenguin();
    const bubble = screen.getByRole("status");
    expect(bubble.className).not.toContain("whitespace-nowrap");
    expect(bubble.className).toContain("w-max");
    expect(bubble.className).toContain("max-w-[calc(100vw-2rem)]");
  });

  it("is a button with a name only when it can be tapped", () => {
    const view = render(<Penguin pose="neutral" size={96} alive words={words} />);
    expect(screen.getByRole("button", { name: "Penguin" })).toBeTruthy();
    expect(svg().getAttribute("aria-hidden")).toBe("true");
    view.rerender(<Penguin pose="neutral" size={96} alive words={words} quiet />);
    expect(screen.queryByRole("button")).toBeNull();
    view.rerender(<Penguin pose="neutral" size={96} alive />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(svg().getAttribute("aria-hidden")).toBe("true");
  });

  it("drops the flower on five taps within 1.6 s, says Oih! and climbs back after 2.8 s", () => {
    const onFlowerDrop = vi.fn();
    render(<Penguin pose="neutral" size={96} alive words={words} onFlowerDrop={onFlowerDrop} />);
    for (let i = 0; i < 4; i++) {
      tapPenguin();
      advance(300);
    }
    expect(wrapper().classList.contains("pg-drop")).toBe(false);
    expect(onFlowerDrop).not.toHaveBeenCalled();
    tapPenguin();
    expect(wrapper().classList.contains("pg-drop")).toBe(true);
    expect(screen.getByRole("status").textContent).toBe("Oih!Oops!");
    expect(onFlowerDrop).toHaveBeenCalledTimes(1);
    advance(2799);
    expect(wrapper().classList.contains("pg-drop")).toBe(true);
    advance(1);
    expect(wrapper().classList.contains("pg-drop")).toBe(false);
  });

  it("does not drop the flower when the five taps take longer than 1.6 s", () => {
    const onFlowerDrop = vi.fn();
    render(<Penguin pose="neutral" size={96} alive words={words} onFlowerDrop={onFlowerDrop} />);
    for (let i = 0; i < 5; i++) {
      tapPenguin();
      advance(500);
    }
    expect(wrapper().classList.contains("pg-drop")).toBe(false);
    expect(onFlowerDrop).not.toHaveBeenCalled();
  });

  it("keeps the flower in place under reduced motion", () => {
    mockMotion(true);
    const onFlowerDrop = vi.fn();
    render(<Penguin pose="neutral" size={96} alive words={words} onFlowerDrop={onFlowerDrop} />);
    for (let i = 0; i < 5; i++) tapPenguin();
    expect(wrapper().classList.contains("pg-drop")).toBe(false);
    expect(onFlowerDrop).not.toHaveBeenCalled();
    expect(screen.getByRole("status").className).not.toContain("pg-say");
  });

  it("ignores taps while quiet", () => {
    const onTap = vi.fn();
    render(<Penguin pose="neutral" size={96} alive words={words} onTap={onTap} quiet />);
    fireEvent.click(svg());
    expect(onTap).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("speaks the word only when an on-device Estonian voice exists", () => {
    const speak = vi.fn();
    const utterances: { text: string; lang: string }[] = [];
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      function (this: { text: string; lang: string }, text: string) {
        this.text = text;
        this.lang = "";
        utterances.push(this);
      },
    );
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "en-GB" }],
      cancel: vi.fn(),
      speak,
    });
    render(<Penguin pose="neutral" size={96} alive words={words} />);
    tapPenguin();
    expect(speak).not.toHaveBeenCalled();
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "en-GB" }, { lang: "et-EE", localService: true }],
      cancel: vi.fn(),
      speak,
    });
    tapPenguin();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(utterances[0]).toMatchObject({ text: "Aitäh!", lang: "et-EE" });
  });
});

describe("inert", () => {
  it("exposes no button, keeps the drawing's name and stays out of the tab order", () => {
    render(<Penguin pose="neutral" size={96} alive title="Veidi" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("img", { name: "Veidi" })).toBeTruthy();
    const button = svg().parentElement as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.tabIndex).toBe(-1);
    expect(button.getAttribute("role")).toBeNull();
  });

  it("keeps the same svg node when quiet flips", () => {
    const words = [{ et: "Tere!", en: "Hello!" }];
    const view = render(<Penguin pose="neutral" size={96} alive words={words} />);
    const node = svg();
    view.rerender(<Penguin pose="neutral" size={96} alive words={words} quiet />);
    expect(svg()).toBe(node);
  });
});
