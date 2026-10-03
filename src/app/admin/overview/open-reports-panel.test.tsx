// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { ItemInfo } from "@/server/admin/content-items";
import type { AdminReport } from "@/server/admin/reports";

import { groupReports } from "../parts/group-reports";
import { OpenReportsPanel } from "./open-reports-panel";

afterEach(cleanup);

const NOW = Date.parse("2026-10-03T12:00:00Z");

const ITEM: ItemInfo = {
  et: "tere",
  en: "hello",
  unit: 1,
  lessonId: "u1l1",
  lessonTitle: "Greetings",
  lessonPosition: 1,
  audio: null,
};
const ITEMS = new Map([["item-a", ITEM]]);

let n = 0;
const report = (over: Partial<AdminReport> = {}): AdminReport => {
  n += 1;
  return {
    id: `r${n}`,
    itemId: "item-a",
    category: "estonian",
    note: "",
    context: {},
    createdAt: "2026-10-03T11:00:00Z",
    resolvedAt: null,
    ...over,
  } as AdminReport;
};

const renderPanel = (reports: AdminReport[], items = ITEMS) =>
  render(<OpenReportsPanel groups={groupReports(reports)} items={items} now={NOW} />);

describe("OpenReportsPanel", () => {
  it("shows one report without a count and with unit and lesson", () => {
    renderPanel([report()]);
    expect(screen.getByText("tere").getAttribute("lang")).toBe("et");
    expect(screen.getByText("hello")).toBeTruthy();
    expect(screen.getByText("1 hour ago")).toBeTruthy();
    expect(screen.getByText("Estonian is wrong · Unit 1 · Greetings")).toBeTruthy();
    expect(screen.getByRole("link", { name: "All reports" }).getAttribute("href")).toBe(
      "/admin/reports",
    );
  });

  it("counts two reports on one item as one group", () => {
    renderPanel([report(), report({ createdAt: "2026-10-03T10:00:00Z" })]);
    expect(screen.getAllByText("tere")).toHaveLength(1);
    expect(screen.getByText("Estonian is wrong, 2 reports · Unit 1 · Greetings")).toBeTruthy();
  });

  it("titles a report without an item by the first line of its note", () => {
    renderPanel([report({ itemId: null, category: "bug", note: "Button stuck\nmore" })]);
    expect(screen.getByText("Button stuck")).toBeTruthy();
    expect(screen.getByText("App bug")).toBeTruthy();
  });

  it("shows the item id and no English or lesson for an item that left the content", () => {
    renderPanel([report({ itemId: "item-gone", category: "audio" })]);
    expect(screen.getByText("item-gone")).toBeTruthy();
    expect(screen.queryByText("hello")).toBeNull();
    expect(screen.getByText("Audio sounds wrong")).toBeTruthy();
  });

  it("leaves out resolved groups and shows only three", () => {
    const items = new Map(
      ["a", "b", "c", "d"].map((k) => [`i-${k}`, { ...ITEM, et: `et-${k}` }] as const),
    );
    renderPanel(
      [
        report({ itemId: "i-a", createdAt: "2026-10-03T11:04:00Z" }),
        report({ itemId: "i-b", createdAt: "2026-10-03T11:03:00Z" }),
        report({ itemId: "i-c", createdAt: "2026-10-03T11:02:00Z" }),
        report({ itemId: "i-d", createdAt: "2026-10-03T11:01:00Z" }),
        report({ itemId: "i-x", resolvedAt: "2026-10-03T11:30:00Z" }),
      ],
      items,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText("et-d")).toBeNull();
  });

  it("says so when there are no open reports", () => {
    renderPanel([report({ resolvedAt: "2026-10-03T11:30:00Z" })]);
    expect(screen.getByText("No open reports.")).toBeTruthy();
  });

  it("shows a note with markup as text", () => {
    const note = "<img src=x onerror=alert(1)>";
    const { container } = renderPanel([report({ itemId: null, note })]);
    expect(screen.getByText(note)).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });
});
