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

  it("shows the unit test row with Start to the gate intro when offered", () => {
    const href = "/session?kind=test&unit=1&mode=gate&intro=1&from=progress";
    renderRow({ ...ACTIVE, test: { state: "offered", href } }, true);
    expect(screen.getByText("Unit test")).toBeTruthy();
    expect(screen.getByText("To pass: 16 of 20")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start the unit 1 test" }).getAttribute("href")).toBe(
      href,
    );
  });

  it("shows the passed score and no Start once the test is passed", () => {
    renderRow({ ...ACTIVE, passed: true, test: { state: "passed", score: 17.5 } }, true);
    expect(screen.getByText("Passed, 17.5 of 20")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Start the unit/ })).toBeNull();
    expect(screen.getByText("Unit 1, passed")).toBeTruthy();
  });

  it("says Again tomorrow after a failed try today, with no Start", () => {
    renderRow({ ...ACTIVE, test: { state: "tomorrow" } }, true);
    expect(screen.getByText("Again tomorrow")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Start the unit/ })).toBeNull();
  });

  it("has no unit test row when the unit has no test", () => {
    renderRow(ACTIVE, true);
    expect(screen.queryByText("Unit test")).toBeNull();
  });

  it("hides the unit test row with the lessons when closed", () => {
    renderRow({ ...ACTIVE, test: { state: "tomorrow" } }, false);
    expect(screen.getByText("Unit test").closest("[hidden]")).not.toBeNull();
  });

  it("offers Test out to the test-out intro only when the unit has an href for it", () => {
    const href = "/session?kind=test&unit=3&mode=out&intro=1&from=progress";
    renderRow({ ...LOCKED, testOutHref: href }, false);
    expect(screen.getByRole("link", { name: "Test out of unit 3" }).getAttribute("href")).toBe(
      href,
    );
    expect(screen.getByText("Test out")).toBeTruthy();
  });

  it("offers Test out on the active unit too", () => {
    const href = "/session?kind=test&unit=1&mode=out&intro=1&from=progress";
    renderRow({ ...ACTIVE, testOutHref: href }, true);
    expect(screen.getByRole("link", { name: "Test out of unit 1" }).getAttribute("href")).toBe(
      href,
    );
    expect(screen.getByRole("link", { name: "Hello and goodbye" })).toBeTruthy();
  });

  it("puts the active unit's Test out on its own line under the subtitle, not beside the figure", () => {
    const href = "/session?kind=test&unit=1&mode=out&intro=1&from=progress";
    renderRow({ ...ACTIVE, testOutHref: href }, false);
    const button = screen.getByRole("button", { name: /Hello and how Estonian sounds/ });
    const link = screen.getByRole("link", { name: "Test out of unit 1" });
    // A line of its own after the button, indented to the name's column (12 + 40 + 12 px).
    expect(button.contains(link)).toBe(false);
    expect(link.parentElement?.previousElementSibling).toBe(button);
    expect(link.parentElement?.className.split(" ")).toContain("pl-16");
    expect(link.parentElement?.className).not.toContain("absolute");
    // The button keeps its full width for the name, the % and the chevron.
    expect(button.className.split(" ")).not.toContain("pr-36");
    expect(link.className).toContain("min-h-11");
  });

  it("keeps a locked unit's Test out beside the name, out of the button", () => {
    const href = "/session?kind=test&unit=3&mode=out&intro=1&from=progress";
    renderRow({ ...LOCKED, testOutHref: href }, false);
    const button = screen.getByRole("button", { name: /Asking and answering/ });
    const link = screen.getByRole("link", { name: "Test out of unit 3" });
    expect(button.contains(link)).toBe(false);
    expect(link.parentElement?.className.split(" ")).toContain("absolute");
    expect(button.className.split(" ")).toContain("pr-36");
  });

  it("leaves the row as it is when Test out is pressed", () => {
    const href = "/session?kind=test&unit=1&mode=out&intro=1&from=progress";
    renderRow({ ...ACTIVE, testOutHref: href }, false);
    const button = screen.getByRole("button", { name: /Hello and how Estonian sounds/ });
    fireEvent.click(screen.getByRole("link", { name: "Test out of unit 1" }));
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows no Test out without a test-out href", () => {
    renderRow(LOCKED, false);
    expect(screen.queryByText("Test out")).toBeNull();
  });
});
