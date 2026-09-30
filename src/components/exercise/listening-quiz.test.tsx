// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";

import type { Dialogue } from "@/contracts/content";

import { DIALOGUE_AUDIO_FIXTURE } from "./__fixtures__/lesson";
import { QUIZ_DIALOGUE_FIXTURE } from "./__fixtures__/quiz";
import { ListeningQuiz } from "./listening-quiz";

const played: HTMLAudioElement[] = [];
let pause: MockInstance<HTMLMediaElement["pause"]>;

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  played.length = 0;
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    played.push(this);
    return Promise.resolve();
  });
  pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup(autoplay?: boolean, dialogue: Dialogue = QUIZ_DIALOGUE_FIXTURE) {
  const onDone = vi.fn();
  render(
    <ListeningQuiz
      dialogue={dialogue}
      learner="Sina"
      audio={DIALOGUE_AUDIO_FIXTURE}
      onDone={onDone}
      {...(autoplay === undefined ? {} : { autoplay })}
    />,
  );
  return { onDone };
}

const click = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const next = () => screen.getByRole<HTMLButtonElement>("button", { name: "Next" });
const option = (name: string) => screen.getByRole("button", { name });

describe("listening quiz", () => {
  it("plays the conversation when the listen screen opens", () => {
    setup();
    expect(screen.getByText(/Listen to the whole conversation/)).toBeTruthy();
    expect(played).toHaveLength(1);
    expect(played[0]?.getAttribute("src")).toBe("/audio/fixture-d1.m4a");
    expect(screen.queryByText("Kohvikus")).toBeNull();
  });

  it("does not autoplay when autoplay is off, and Play conversation starts it", () => {
    setup(false);
    expect(played).toHaveLength(0);
    click("Play conversation");
    expect(played).toHaveLength(1);
  });

  it("stops the conversation when leaving the listen screen", () => {
    setup();
    pause.mockClear();
    click("To the questions");
    expect(pause).toHaveBeenCalled();
    expect(screen.getByText("Question 1 of 2")).toBeTruthy();
  });

  it("keeps Next disabled until a pick, then enables and focuses it", () => {
    setup(false);
    click("To the questions");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "What does the customer order?",
    );
    expect(next().disabled).toBe(true);
    fireEvent.click(option("Tea"));
    expect(next().disabled).toBe(false);
    expect(document.activeElement).toBe(next());
  });

  it("moves focus to each new screen's heading", () => {
    setup(false);
    click("To the questions");
    const heading = () => screen.getByRole("heading", { level: 1 });
    expect(document.activeElement).toBe(heading());
    expect(heading().textContent).toBe("What does the customer order?");
    fireEvent.click(option("Coffee"));
    expect(document.activeElement).toBe(next());
    click("Next");
    expect(document.activeElement).toBe(heading());
    expect(heading().textContent).toBe("How much does it cost?");
    fireEvent.click(option("Two euros"));
    click("Next");
    expect(document.activeElement).toBe(heading());
    expect(heading().textContent).toBe("Kohvikus");
  });

  it("hides and shows the English on the transcript", () => {
    setup(false);
    click("To the questions");
    fireEvent.click(option("Coffee"));
    click("Next");
    fireEvent.click(option("Two euros"));
    click("Next");
    const english = QUIZ_DIALOGUE_FIXTURE.lines[0]?.en ?? "";
    expect(screen.getByText(english)).toBeTruthy();
    click("Hide English");
    expect(screen.queryByText(english)).toBeNull();
    click("Show English");
    expect(screen.getByText(english)).toBeTruthy();
  });

  it("marks the right option, and a wrong pick as wrong", () => {
    setup(false);
    click("To the questions");
    fireEvent.click(option("Tea"));
    expect(option("Tea").getAttribute("data-state")).toBe("miss");
    expect(option("Coffee").getAttribute("data-state")).toBe("right");
    expect(option("Juice").getAttribute("data-state")).toBeNull();
    click("Next");
    fireEvent.click(option("Two euros"));
    expect(option("Two euros").getAttribute("data-state")).toBe("right");
    expect(option("Three euros").getAttribute("data-state")).toBeNull();
  });

  it("ignores a second pick", () => {
    const { onDone } = setup(false);
    click("To the questions");
    fireEvent.click(option("Tea"));
    fireEvent.click(option("Coffee"));
    expect(option("Tea").getAttribute("data-state")).toBe("miss");
    click("Next");
    fireEvent.click(option("Two euros"));
    fireEvent.click(option("Three euros"));
    expect(option("Two euros").getAttribute("data-state")).toBe("right");
    expect(option("Three euros").getAttribute("data-state")).toBeNull();
    click("Next");
    expect(screen.getByText("1 of 2 right")).toBeTruthy();
    click("Continue");
    expect(onDone).toHaveBeenCalledExactlyOnceWith({ score: 1, of: 2 });
  });

  it("goes straight to the transcript without a score when there are no questions", () => {
    const { onDone } = setup(false, { ...QUIZ_DIALOGUE_FIXTURE, questions: [] });
    click("To the questions");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Kohvikus");
    expect(screen.getByRole("list", { name: "Dialogue" })).toBeTruthy();
    expect(screen.queryByText(/right/)).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
    click("Continue");
    expect(onDone).toHaveBeenCalledExactlyOnceWith({ score: 0, of: 0 });
  });

  it("replays the whole conversation from Hear it again", () => {
    setup(false);
    click("To the questions");
    click("Hear it again");
    expect(played).toHaveLength(1);
    expect(played[0]?.getAttribute("src")).toBe("/audio/fixture-d1.m4a");
  });

  it("shows the transcript with the score and passes it to onDone on Continue", () => {
    const { onDone } = setup(false);
    click("To the questions");
    fireEvent.click(option("Coffee"));
    click("Next");
    fireEvent.click(option("Three euros"));
    click("Next");
    expect(screen.getByText("1 of 2 right")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Kohvikus");
    const lines = within(screen.getByRole("list", { name: "Dialogue" }));
    expect(lines.getByText("Kaks eurot.")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    click("Continue");
    expect(onDone).toHaveBeenCalledExactlyOnceWith({ score: 1, of: 2 });
  });

  it("scores every question right", () => {
    const { onDone } = setup(false);
    click("To the questions");
    fireEvent.click(option("Coffee"));
    click("Next");
    fireEvent.click(option("Two euros"));
    click("Next");
    expect(screen.getByText("2 of 2 right")).toBeTruthy();
    click("Continue");
    expect(onDone).toHaveBeenCalledWith({ score: 2, of: 2 });
  });

  it("gives every audio button an accessible name", () => {
    setup(false);
    for (const b of screen.getAllByRole("button"))
      expect(b.textContent || b.ariaLabel).toBeTruthy();
    click("To the questions");
    expect(screen.getByRole("button", { name: "Hear it again" })).toBeTruthy();
    fireEvent.click(option("Coffee"));
    click("Next");
    fireEvent.click(option("Two euros"));
    click("Next");
    for (let i = 1; i <= QUIZ_DIALOGUE_FIXTURE.lines.length; i++) {
      const group = screen.getByRole("group", { name: `Line ${String(i)}` });
      expect(within(group).getByRole("button", { name: "Play" })).toBeTruthy();
      expect(within(group).getByRole("button", { name: "Play slowly" })).toBeTruthy();
    }
  });
  it("announces nothing before a pick", () => {
    setup(false);
    click("To the questions");
    expect(screen.getByRole("status").textContent).toBe("");
    expect(document.querySelector("[data-state='correct']")).toBeNull();
  });

  it("announces a right pick and marks it with a correct badge", () => {
    setup(false);
    click("To the questions");
    fireEvent.click(option("Coffee"));
    expect(screen.getByRole("status").textContent).toBe("Õige! Correct.");
    expect(option("Coffee").querySelector("[data-state='correct']")).toBeTruthy();
    expect(option("Coffee").textContent).toBe("Coffee");
  });

  it("announces a wrong pick, marking it wrong and the answer correct", () => {
    setup(false);
    click("To the questions");
    fireEvent.click(option("Tea"));
    expect(screen.getByRole("status").textContent).toBe("Not quite. The answer is Coffee");
    expect(option("Tea").querySelector("[data-state='wrong']")).toBeTruthy();
    expect(option("Coffee").querySelector("[data-state='correct']")).toBeTruthy();
  });
});
