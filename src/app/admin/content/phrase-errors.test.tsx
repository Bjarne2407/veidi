// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PhraseErrors } from "./phrase-errors";
import type { PhraseRowData } from "./shape";

afterEach(cleanup);

const row = (over: Partial<PhraseRowData>): PhraseRowData => ({
  itemId: "a",
  et: "Tere",
  en: "Hello",
  lesson: "2.3",
  attempts: 8,
  wrong: 2,
  openReports: 0,
  rate: 25,
  ...over,
});

describe("PhraseErrors", () => {
  it("shows the Estonian marked as such, the English, the lesson label, counts and rate", () => {
    render(<PhraseErrors rows={[row({})]} />);
    expect(screen.getByText("Tere").getAttribute("lang")).toBe("et");
    expect(screen.getByText("Hello")).toBeTruthy();
    const cells = within(screen.getAllByRole("row")[1]!).getAllByRole("cell");
    expect(cells[1]?.textContent).toBe("2.3");
    expect(cells[2]?.textContent).toContain("8");
    expect(cells[3]?.textContent).toContain("25%");
  });

  it("gives the phone grid a free middle column so the attempts text keeps clear of the rate", () => {
    render(<PhraseErrors rows={[row({ attempts: 1337 })]} />);
    const tr = screen.getAllByRole("row")[1]!;
    expect(tr.className).toContain("grid-cols-[auto_1fr_auto]");
    expect(tr.className).not.toContain("grid-cols-3");
  });

  it("names the columns", () => {
    render(<PhraseErrors rows={[row({})]} />);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Phrase",
      "Lesson",
      "Attempts",
      "Wrong",
      "Reports",
    ]);
  });

  it("shows the item id and a dash for the lesson when the item left the content", () => {
    render(
      <PhraseErrors
        rows={[row({ itemId: "old-1", et: null, en: null, lesson: null, wrong: 5, rate: 100 })]}
      />,
    );
    const id = screen.getByText("old-1");
    expect(id.getAttribute("lang")).toBeNull();
    const cells = within(screen.getAllByRole("row")[1]!).getAllByRole("cell");
    expect(cells[1]?.textContent).toBe("–");
  });

  it("links open reports to the reports page with a 44px hit area and shows a dash for none", () => {
    render(
      <PhraseErrors
        rows={[row({ openReports: 3 }), row({ itemId: "b", et: "Aitäh", openReports: 0 })]}
      />,
    );
    const link = screen.getByRole("link", { name: "3 open" });
    expect(link.getAttribute("href")).toBe("/admin/reports");
    expect(link.className).toContain("before:-inset-y-3");
    expect(link.className).toContain("text-ink");
    expect(screen.getAllByRole("link")).toHaveLength(1);
    const second = within(screen.getAllByRole("row")[2]!).getAllByRole("cell");
    expect(second[4]?.textContent).toBe("–");
  });

  it("says so when there are no rows", () => {
    render(<PhraseErrors rows={[]} />);
    expect(
      screen.getByText("No phrases with 5 or more attempts and a wrong answer yet."),
    ).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
