// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Penguin } from "./penguin";

let frames: FrameRequestCallback[] = [];
let observers: { cb: IntersectionObserverCallback; seen: Set<Element> }[] = [];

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

/** Rects come from `data-rect="left,top,width,height"`; the penguin svg sits at 100,100, 100 wide. */
function mockLayout() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const [left = 0, top = 0, width = 0, height = 0] = (
      this.getAttribute("data-rect") ?? (this.tagName === "svg" ? "100,100,100,100" : "0,0,0,0")
    )
      .split(",")
      .map(Number);
    return { left, top, width, height, right: left + width, bottom: top + height } as DOMRect;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    font: "",
    measureText: () => ({ width: 40 }),
  } as unknown as CanvasRenderingContext2D);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });
  frames = [];
  observers = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      seen = new Set<Element>();
      constructor(cb: IntersectionObserverCallback) {
        observers.push({ cb, seen: this.seen });
      }
      observe = (el: Element) => this.seen.add(el);
      unobserve = (el: Element) => this.seen.delete(el);
      disconnect = () => {
        this.seen.clear();
      };
    },
  );
  mockMotion(false);
  mockLayout();
  vi.spyOn(Math, "random").mockReturnValue(0.9); // no blink, idle glance aside
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const svg = () => document.querySelector("svg")!;
const pupils = () => document.querySelector<SVGGElement>(".pg-pupils")!;

function frame() {
  const run = frames;
  frames = [];
  act(() => {
    run.forEach((cb) => {
      cb(performance.now());
    });
  });
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function movePointer(x: number, y: number) {
  fireEvent.pointerMove(window, { clientX: x, clientY: y });
}

/** Horizontal pupil shift in px as a number. */
const shiftX = () => Number(/translate\(([-\d.]+)px/.exec(pupils().style.transform)?.[1]);
const shift = () => pupils().style.transform;

describe("shared loop", () => {
  it("uses one pointermove listener and one frame loop for two penguins", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const first = render(<Penguin pose="neutral" size={96} alive />);
    const second = render(<Penguin pose="neutral" size={96} alive />);
    const moves = (spy: typeof add) => spy.mock.calls.filter(([type]) => type === "pointermove");
    expect(moves(add)).toHaveLength(1);
    expect(frames).toHaveLength(1);
    frame();
    expect(frames).toHaveLength(1);
    first.unmount();
    expect(moves(remove)).toHaveLength(0);
    second.unmount();
    expect(moves(remove)).toHaveLength(1);
  });

  it("skips a penguin the observer reports off screen", () => {
    render(<Penguin pose="neutral" size={96} alive />);
    movePointer(0, 138);
    frame();
    const before = shift();
    expect(shiftX()).toBeLessThan(0);
    const [observer] = observers;
    act(() => {
      observer!.cb(
        [{ target: svg(), isIntersecting: false } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    movePointer(1000, 138);
    frame();
    expect(shift()).toBe(before);
    act(() => {
      observer!.cb(
        [{ target: svg(), isIntersecting: true } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    frame();
    expect(shiftX()).toBeGreaterThan(0);
  });
});

describe("blink", () => {
  it("shuts the eyes after the scheduled delay and opens them 130 ms later", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.3); // delay 2520 ms, blinks, single
    render(<Penguin pose="neutral" size={96} alive />);
    advance(2519);
    expect(svg().classList.contains("pg-blink")).toBe(false);
    advance(1);
    expect(svg().classList.contains("pg-blink")).toBe(true);
    advance(129);
    expect(svg().classList.contains("pg-blink")).toBe(true);
    advance(1);
    expect(svg().classList.contains("pg-blink")).toBe(false);
    advance(300);
    expect(svg().classList.contains("pg-blink")).toBe(false);
  });

  it("blinks twice one time in five", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1); // delay 2040 ms, blinks, double
    render(<Penguin pose="neutral" size={96} alive />);
    advance(2040);
    expect(svg().classList.contains("pg-blink")).toBe(true);
    advance(130);
    expect(svg().classList.contains("pg-blink")).toBe(false);
    advance(130);
    expect(svg().classList.contains("pg-blink")).toBe(true);
    advance(110);
    expect(svg().classList.contains("pg-blink")).toBe(false);
  });

  it("does not blink under reduced motion", () => {
    mockMotion(true);
    vi.spyOn(Math, "random").mockReturnValue(0.3);
    render(<Penguin pose="neutral" size={96} alive />);
    for (let i = 0; i < 60; i++) {
      advance(1000);
      expect(svg().classList.contains("pg-blink")).toBe(false);
    }
  });
});

describe("eye target", () => {
  it("follows a fresh pointer", () => {
    render(<Penguin pose="neutral" size={96} alive />);
    movePointer(0, 138.5);
    frame();
    expect(shift()).toBe("translate(-2.40px, 0.00px)");
    movePointer(1000, 138.5);
    frame();
    expect(shift()).toBe("translate(2.40px, 0.00px)");
  });

  it("falls to an idle glance once the pointer is 3 s old", () => {
    render(<Penguin pose="neutral" size={96} alive />);
    movePointer(0, 138.5);
    advance(2999);
    frame();
    expect(shiftX()).toBeLessThan(-2);
    advance(1);
    frame();
    expect(shift()).toBe("translate(1.60px, 0.96px)");
  });

  function Watching({ glanceAt }: { glanceAt?: number }) {
    return (
      <>
        <input data-rect="400,138,200,20" defaultValue="" aria-label="answer" ref={inputRef} />
        <div data-rect="0,138,0,0" data-testid="tile" />
        <Penguin
          pose="neutral"
          size={96}
          alive
          caretRef={inputRef}
          {...(glanceAt === undefined
            ? {}
            : { glance: { target: screen.getByTestId("tile"), at: glanceAt } })}
        />
      </>
    );
  }
  const inputRef = createRef<HTMLInputElement>();

  it("looks at the end of the typed text while the answer box has focus, over the pointer", () => {
    render(<Watching />);
    movePointer(0, 138.5);
    frame();
    expect(shiftX()).toBeLessThan(0);
    act(() => {
      screen.getByLabelText("answer").focus();
    });
    frame();
    expect(shiftX()).toBeGreaterThan(0);
    act(() => {
      screen.getByLabelText("answer").blur();
    });
    frame();
    expect(shiftX()).toBeLessThan(0);
  });

  it("looks at a requested glance for 600 ms, over the caret, then back to the caret", () => {
    const view = render(<Watching />);
    act(() => {
      screen.getByLabelText("answer").focus();
    });
    frame();
    expect(shiftX()).toBeGreaterThan(0);
    view.rerender(<Watching glanceAt={performance.now()} />);
    frame();
    expect(shiftX()).toBeLessThan(0);
    advance(599);
    frame();
    expect(shiftX()).toBeLessThan(0);
    advance(1);
    frame();
    expect(shiftX()).toBeGreaterThan(0);
  });

  it("keeps following the pointer under reduced motion but holds still when idle", () => {
    mockMotion(true);
    render(<Penguin pose="neutral" size={96} alive />);
    frame();
    expect(shift()).toBe("translate(0.00px, 0.00px)");
    movePointer(0, 138.5);
    frame();
    expect(shiftX()).toBeLessThan(0);
    advance(3000);
    frame();
    expect(shift()).toBe("translate(0.00px, 0.00px)");
  });
});

describe("quiet toggling", () => {
  it("keeps the same svg and its moving pupils after quiet goes on and off", () => {
    const words = [{ et: "Tere!", en: "Hello!" }];
    const view = render(<Penguin pose="neutral" size={96} alive words={words} />);
    const before = svg();
    view.rerender(<Penguin pose="neutral" size={96} alive words={words} quiet />);
    view.rerender(<Penguin pose="neutral" size={96} alive words={words} />);
    expect(svg()).toBe(before);
    expect(before.isConnected).toBe(true);
    movePointer(0, 138.5);
    frame();
    expect(shift()).toBe("translate(-2.40px, 0.00px)");
    movePointer(1000, 138.5);
    frame();
    expect(shift()).toBe("translate(2.40px, 0.00px)");
  });

  it("blinks the mounted svg after quiet goes on and off", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.3); // blinks after 2520 ms
    const words = [{ et: "Tere!", en: "Hello!" }];
    const view = render(<Penguin pose="neutral" size={96} alive words={words} />);
    const before = svg();
    view.rerender(<Penguin pose="neutral" size={96} alive words={words} quiet />);
    view.rerender(<Penguin pose="neutral" size={96} alive words={words} />);
    expect(svg()).toBe(before);
    advance(2520);
    expect(before.classList.contains("pg-blink")).toBe(true);
  });
});
