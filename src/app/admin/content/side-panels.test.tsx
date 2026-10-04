// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { kindRows, modeRows } from "./shape";
import { ModeErrors, ReportKinds } from "./side-panels";

afterEach(cleanup);

const widths = (c: HTMLElement) =>
  [...c.querySelectorAll<HTMLElement>("[data-tone]")].map((b) => b.style.width);

describe("ModeErrors", () => {
  it("shows a dash, 0 answers and an empty bar for a mode without answers", () => {
    const { container } = render(
      <ModeErrors
        rows={modeRows([
          { mode: "tiles", answers: 50, wrong: 5, wrongShare: 0.1 },
          { mode: "produce", answers: 0, wrong: 0, wrongShare: null },
          { mode: "cloze", answers: 20, wrong: 10, wrongShare: 0.5 },
          { mode: "dictate", answers: 4, wrong: 1, wrongShare: 0.25 },
        ])}
      />,
    );
    const items = [...container.querySelectorAll("li")].map((li) => li.textContent);
    expect(items).toEqual([
      "Dictation25% 4 answers",
      "Typing– 0 answers",
      "Gap50% 20 answers",
      "Word tiles10% 50 answers",
    ]);
    expect(widths(container)).toEqual(["25%", "0%", "50%", "10%"]);
    expect(container.querySelector("[data-tone='wrong']")).not.toBeNull();
  });
});

describe("ReportKinds", () => {
  it("lists all five kinds at 0 with empty bars", () => {
    const { container } = render(<ReportKinds rows={kindRows([])} />);
    expect(container.querySelectorAll("li")).toHaveLength(5);
    for (const label of [
      "Estonian is wrong",
      "Translation is wrong",
      "Audio sounds wrong",
      "App bug",
      "Other",
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.getAllByText("0")).toHaveLength(5);
    expect(widths(container)).toEqual(["0%", "0%", "0%", "0%", "0%"]);
  });

  it("puts the most reported kind first with its bar full", () => {
    const { container } = render(
      <ReportKinds
        rows={kindRows([
          { category: "estonian", reports: 1 },
          { category: "audio", reports: 4 },
          { category: "translation", reports: 0 },
          { category: "bug", reports: 0 },
          { category: "other", reports: 0 },
        ])}
      />,
    );
    expect(container.querySelector("li")?.textContent).toBe("Audio sounds wrong4");
    expect(widths(container)[0]).toBe("100%");
    expect(widths(container)[1]).toBe("25%");
  });
});

describe("ModeErrors counts", () => {
  it("groups thousands in the answer count", () => {
    render(
      <ModeErrors
        rows={modeRows([{ mode: "dictate", answers: 8647, wrong: 100, wrongShare: 0.1 }])}
      />,
    );
    expect(screen.getByText("8,647 answers")).toBeTruthy();
  });
});
