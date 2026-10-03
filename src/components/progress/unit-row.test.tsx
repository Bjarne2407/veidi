// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UnitView } from "./progress-types";
import { UnitRow } from "./unit-row";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const ACTIVE: UnitView = {
  number: 1,
  name: "Hello and how Estonian sounds",
  state: "active",
  steadyPct: 40,
  petals: 3,
  lessons: [
    { id: "u01-1", title: "Hello and goodbye", learned: true },
    { id: "u01-2", title: "Please, thank you, sorry", learned: false },
  ],
};

const LOCKED: UnitView = {
  number: 3,
  name: "Asking and answering",
  state: "locked",
  unlockHint: "Opens after unit 2",
  lessons: [
    { id: "u03-1", title: "Yes or no: kas", learned: false },
    { id: "u03-2", title: "Who, what, where, when", learned: false },
  ],
};

const renderRow = (unit: UnitView, openAtFirst: boolean) =>
  render(
    <ul>
      <UnitRow unit={unit} openAtFirst={openAtFirst} />
    </ul>,
  );

const chevron = (button: HTMLElement) => button.querySelectorAll("svg").item(1);

describe("UnitRow", () => {
  it("shows its lessons when open and says so with aria-expanded", () => {
    renderRow(ACTIVE, true);
    const button = screen.getByRole("button", { name: /Hello and how Estonian sounds/ });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Hello and goodbye" })).toBeTruthy();
  });

  it("hides its lessons when closed", () => {
    renderRow(ACTIVE, false);
    const button = screen.getByRole("button", { name: /Hello and how Estonian sounds/ });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("link", { name: "Hello and goodbye" })).toBeNull();
  });

  it("names its lesson list with aria-controls, open or closed", () => {
    renderRow(ACTIVE, false);
    const button = screen.getByRole("button", { name: /Hello and how Estonian sounds/ });
    const id = button.getAttribute("aria-controls") ?? "";
    expect(id).not.toBe("");
    const list = document.getElementById(id);
    expect(list?.tagName).toBe("UL");
    expect(list?.textContent).toContain("Hello and goodbye");
    fireEvent.click(button);
    expect(document.getElementById(id)?.hidden).toBe(false);
    expect(screen.getByRole("list", { name: "Lessons of unit 1" }).id).toBe(id);
  });

  it("names its button by the unit, without the flower's petals", () => {
    renderRow(ACTIVE, false);
    expect(
      // jsdom joins the parts without spaces; a browser spaces the grid's items.
      screen.getByRole("button", {
        name: /^Hello and how Estonian sounds\s*Unit 1, 40% steady\s*40%$/,
      }),
    ).toBeTruthy();
  });

  it("opens and closes on a press", () => {
    renderRow(ACTIVE, false);
    const button = screen.getByRole("button", { name: /Hello and how Estonian sounds/ });
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Hello and goodbye" })).toBeTruthy();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("link", { name: "Hello and goodbye" })).toBeNull();
  });

  it("turns the chevron up when open, down when closed, instantly under reduced motion", () => {
    renderRow(ACTIVE, false);
    const button = screen.getByRole("button", { name: /Hello and how Estonian sounds/ });
    const closed = chevron(button).getAttribute("class") ?? "";
    expect(closed.split(" ")).toContain("rotate-90");
    expect(closed).toContain("motion-reduce:transition-none");
    fireEvent.click(button);
    const open = chevron(button).getAttribute("class") ?? "";
    expect(open.split(" ")).toContain("-rotate-90");
    expect(open.split(" ")).not.toContain("rotate-90");
  });

  it("opens a locked unit too and lists its lessons greyed, none linked", () => {
    renderRow(LOCKED, false);
    const button = screen.getByRole("button", { name: /Asking and answering/ });
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    for (const name of ["Yes or no: kas", "Who, what, where, when"]) {
      const lesson = screen.getByRole("link", { name });
      expect(lesson.getAttribute("aria-disabled")).toBe("true");
      expect(lesson.hasAttribute("href")).toBe(false);
    }
  });

  it("is a button of at least 44 px", () => {
    renderRow(ACTIVE, false);
    const button = screen.getByRole("button", { name: /Hello and how Estonian sounds/ });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.className).toContain("min-h-11");
  });
});
