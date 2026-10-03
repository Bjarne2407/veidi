// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUDIO_FIXTURE,
  CARDS_LESSON_FIXTURE,
  LESSON_FIXTURE,
  lessonWithItems,
} from "./__fixtures__/lesson";
import { LessonIntro } from "./lesson-intro";

const elementScrollTo = vi.fn();
const windowScrollTo = vi.fn();
const pause = vi.fn();

beforeEach(() => {
  elementScrollTo.mockClear();
  windowScrollTo.mockClear();
  pause.mockClear();
  Element.prototype.scrollTo = elementScrollTo;
  vi.stubGlobal("scrollTo", windowScrollTo);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup(lesson = CARDS_LESSON_FIXTURE, wrapped = true) {
  const onPractise = vi.fn();
  const intro = <LessonIntro lesson={lesson} audio={AUDIO_FIXTURE} onPractise={onPractise} />;
  const { container } = render(wrapped ? <div style={{ overflowY: "auto" }}>{intro}</div> : intro);
  return { onPractise, container };
}

const next = () => {
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
};
const back = () => {
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
};
const advance = (n: number) => {
  for (let i = 0; i < n; i += 1) next();
};
const region = () => screen.getByRole("region", { name: "New lesson" });
const count = () => within(region()).getByText(/^\d+ of \d+$/).textContent;
const segments = () => [...region().querySelectorAll("[aria-hidden='true'] > i")];

describe("lesson intro", () => {
  it("opens on the title card with the first paragraph only and no Back", () => {
    setup();
    expect(within(region()).getByText("New lesson")).toBeTruthy();
    expect(count()).toBe("1 of 6");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Hello and goodbye");
    expect(screen.getByText(/Estonian is written the way it sounds/)).toBeTruthy();
    expect(screen.queryByText("Four vowels are new:")).toBeNull();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("shows the second paragraph with its table after Continue, and Back returns", () => {
    setup();
    next();
    expect(count()).toBe("2 of 6");
    expect(screen.getByText("Four vowels are new:")).toBeTruthy();
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.queryByText(/Estonian is written the way it sounds/)).toBeNull();
    back();
    expect(count()).toBe("1 of 6");
    expect(screen.getByText(/Estonian is written the way it sounds/)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("reaches the phrases with Practice these and no Continue after five presses", () => {
    setup();
    advance(5);
    expect(count()).toBe("6 of 6");
    expect(
      within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem"),
    ).toHaveLength(CARDS_LESSON_FIXTURE.items.length);
    expect(screen.getByRole("button", { name: "Practice these" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
  });

  it("lists the first group only on the last screen of an 11-phrase lesson", () => {
    setup(lessonWithItems(11));
    advance(5);
    const rows = within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    expect(screen.getByText("Fraas 4")).toBeTruthy();
    expect(screen.queryByText("Fraas 5")).toBeNull();
  });

  it("does not practise on Continue and practises once on Practice these", () => {
    const { onPractise } = setup();
    advance(5);
    expect(onPractise).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
    expect(onPractise).toHaveBeenCalledOnce();
  });

  it("draws one segment per screen and fills those up to the current one", () => {
    setup();
    expect(segments()).toHaveLength(6);
    for (const at of [0, 1, 2]) {
      const filled = segments().map((s) => s.className.includes("bg-ink"));
      expect(filled).toEqual(segments().map((_, n) => n <= at));
      expect(
        segments().every((s) => s.className.includes("bg-ink") !== s.className.includes("bg-rule")),
      ).toBe(true);
      next();
    }
  });

  it("ends the count at 4 without a sound note", () => {
    setup({ ...CARDS_LESSON_FIXTURE, sound: undefined });
    expect(count()).toBe("1 of 4");
    advance(3);
    expect(count()).toBe("4 of 4");
    expect(screen.getByRole("button", { name: "Practice these" })).toBeTruthy();
  });

  it("ends the count at 3 for a lesson whose note stays whole", () => {
    setup(LESSON_FIXTURE);
    expect(count()).toBe("1 of 3");
    advance(2);
    expect(count()).toBe("3 of 3");
  });

  it("puts the pairs on the last sound card only", () => {
    setup();
    advance(3);
    expect(screen.queryByText("kore")).toBeNull();
    next();
    expect(screen.getByText("kore")).toBeTruthy();
    expect(screen.getByText("kõre")).toBeTruthy();
  });

  it("focuses the card and scrolls the page's scroller to the top after a change", () => {
    const { container } = setup();
    expect(elementScrollTo).not.toHaveBeenCalled();
    expect(windowScrollTo).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);
    next();
    const card = screen.getByRole("table").closest("[tabindex='-1']");
    expect(card).not.toBeNull();
    expect(document.activeElement).toBe(card);
    expect(elementScrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0 });
    expect(elementScrollTo.mock.contexts[0]).toBe(container.firstElementChild);
    expect(windowScrollTo).not.toHaveBeenCalled();
    back();
    expect(elementScrollTo).toHaveBeenCalledTimes(2);
    expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
  });

  it("scrolls the window to the top after a change when nothing around it scrolls", () => {
    setup(CARDS_LESSON_FIXTURE, false);
    expect(windowScrollTo).not.toHaveBeenCalled();
    next();
    expect(windowScrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0 });
    expect(elementScrollTo).not.toHaveBeenCalled();
  });

  it("has exactly one h1 on every screen and it holds the title", () => {
    setup();
    for (let n = 0; n < 6; n += 1) {
      const headings = screen.getAllByRole("heading", { level: 1 });
      expect(headings).toHaveLength(1);
      expect(headings[0]?.textContent).toBe("Hello and goodbye");
      if (n < 5) next();
    }
  });

  it("sets the title on the card on the first screen and in the header after", () => {
    setup();
    const title = screen.getByRole("heading", { level: 1 });
    expect(title.className).toContain("text-3xl");
    expect(title.className).toContain("leading-[1.05]");
    expect(title.closest("[tabindex='-1']")).not.toBeNull();
    next();
    expect(screen.getByRole("heading", { level: 1 }).closest("[tabindex='-1']")).toBeNull();
  });

  it("sets a paragraph alone on its card one step larger", () => {
    setup();
    const lone = () => region().querySelector("[tabindex='-1'] > div")?.className ?? "";
    expect(lone()).not.toContain("[&_p]:text-xl");
    next();
    expect(lone()).not.toContain("[&_p]:text-xl");
    next();
    expect(lone()).toContain("[&_p]:text-xl");
  });

  it("names the screen New lesson and keeps the old Grammar and Sound regions out", () => {
    setup();
    expect(region()).toBeTruthy();
    expect(screen.queryByLabelText("Grammar")).toBeNull();
    expect(screen.queryByLabelText("Sound")).toBeNull();
  });

  it("shows each phrase in Estonian with its English", () => {
    setup();
    advance(5);
    for (const item of CARDS_LESSON_FIXTURE.items) {
      expect(screen.getByText(item.et)).toBeTruthy();
      expect(screen.getByText(item.en)).toBeTruthy();
    }
  });

  it("stops a playing pair tile when the screen changes", () => {
    setup();
    advance(4);
    fireEvent.click(within(region()).getAllByRole("button", { name: /^Play / })[0]!);
    pause.mockClear();
    back();
    expect(pause).toHaveBeenCalled();
  });

  it("stops a playing phrase when the screen changes", () => {
    setup();
    advance(5);
    fireEvent.click(within(region()).getAllByRole("button", { name: /^Play / })[0]!);
    pause.mockClear();
    back();
    expect(pause).toHaveBeenCalled();
  });

  describe("sound pairs", () => {
    const made: FakeAudio[] = [];
    class FakeAudio extends EventTarget {
      playbackRate = 1;
      constructor(readonly src: string) {
        super();
        made.push(this);
      }
      play = () => Promise.resolve();
      pause = pause;
    }
    beforeEach(() => {
      made.length = 0;
      vi.stubGlobal("Audio", FakeAudio);
    });
    const tile = (name: string) => within(region()).getByRole("button", { name });

    it("names a tile Play, then the word and its English", () => {
      setup();
      advance(4);
      expect(tile("Play kore nice")).toBeTruthy();
      expect(tile("Play kõre hoarse")).toBeTruthy();
    });

    it("plays the word's audio when its tile is tapped", () => {
      setup();
      advance(4);
      fireEvent.click(tile("Play kore nice"));
      expect(made.map((a) => a.src)).toEqual(["/audio/fixture-kore.m4a"]);
    });

    it("pauses the first tile's clip when the other tile is tapped", () => {
      setup();
      advance(4);
      fireEvent.click(tile("Play kore nice"));
      pause.mockClear();
      fireEvent.click(tile("Play kõre hoarse"));
      expect(pause).toHaveBeenCalledOnce();
      expect(made.map((a) => a.src)).toEqual([
        "/audio/fixture-kore.m4a",
        "/audio/fixture-kore-o.m4a",
      ]);
    });

    it("renders a pair word without audio as text with no button", () => {
      const { kõre: _omit, ...audio } = AUDIO_FIXTURE;
      render(<LessonIntro lesson={CARDS_LESSON_FIXTURE} audio={audio} onPractise={vi.fn()} />);
      advance(4);
      expect(screen.getByText("kõre")).toBeTruthy();
      expect(screen.queryByRole("button", { name: /kõre/ })).toBeNull();
      expect(tile("Play kore nice")).toBeTruthy();
    });

    it("has no Play slowly button among the pairs", () => {
      setup();
      advance(4);
      expect(within(region()).queryByRole("button", { name: "Play slowly" })).toBeNull();
    });

    it("shows the playing state on the tile whose clip plays and clears it when the clip ends", () => {
      setup();
      advance(4);
      const first = tile("Play kore nice");
      const circle = () => first.querySelector("span[aria-hidden='true']");
      const waves = () => first.querySelector("svg path:last-child");
      expect(first.getAttribute("data-state")).toBe("idle");
      fireEvent.click(first);
      expect(first.getAttribute("data-state")).toBe("playing");
      expect(circle()?.className).toContain("bg-brand text-brand-ink");
      expect(waves()?.getAttribute("class")).toContain("animate-pulse-w");
      expect(tile("Play kõre hoarse").getAttribute("data-state")).toBe("idle");
      act(() => {
        made[0]!.dispatchEvent(new Event("ended"));
      });
      expect(first.getAttribute("data-state")).toBe("idle");
      expect(circle()?.className).not.toContain("bg-brand text-brand-ink");
      expect(waves()?.getAttribute("class") ?? "").not.toContain("animate-pulse-w");
    });
  });
});
