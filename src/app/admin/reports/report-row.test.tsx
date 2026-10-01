// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReportRow, type ReportRowProps } from "./report-row";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

const open: ReportRowProps = {
  id: "r-1",
  itemId: "c01-1-01",
  phrase: "Tere!",
  category: "estonian",
  note: "Missing the comma",
  context: {
    itemId: "c01-1-01",
    mode: "produce",
    answer: "tere",
    path: "/learn",
    appVersion: "abc123",
  },
  createdAt: "2026-01-04T10:00:00.000Z",
  resolvedAt: null,
};

function renderRow(props: ReportRowProps) {
  render(
    <ul>
      <ReportRow {...props} />
    </ul>,
  );
}

describe("ReportRow", () => {
  it("shows the phrase, category, note, context, date and a Mark resolved button", () => {
    renderRow(open);
    expect(screen.getByText("Tere!")).toBeTruthy();
    expect(screen.getByText("Estonian is wrong")).toBeTruthy();
    expect(screen.getByText("Missing the comma")).toBeTruthy();
    expect(screen.getByText("Exercise")).toBeTruthy();
    expect(screen.getByText("produce")).toBeTruthy();
    expect(screen.getByText("tere")).toBeTruthy();
    expect(screen.getByText("/learn")).toBeTruthy();
    expect(screen.getByText("abc123")).toBeTruthy();
    expect(screen.getByText("4 Jan 2026")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mark resolved" })).toBeTruthy();
  });

  it("shows the raw item id when the item left the content", () => {
    renderRow({ ...open, phrase: null, itemId: "c99-9-99" });
    expect(screen.getByText("c99-9-99")).toBeTruthy();
  });

  it("shows no phrase and no empty context labels for a general report", () => {
    renderRow({
      ...open,
      itemId: null,
      phrase: null,
      category: "bug",
      context: { path: "/", appVersion: "abc123" },
    });
    expect(screen.getByText("App bug")).toBeTruthy();
    expect(screen.queryByText("Exercise")).toBeNull();
    expect(screen.queryByText("Typed")).toBeNull();
  });

  it("marks a resolved report as Resolved, quieter, without the button", () => {
    renderRow({ ...open, resolvedAt: "2026-01-05T10:00:00.000Z" });
    expect(screen.getByText("Resolved")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mark resolved" })).toBeNull();
    expect(screen.getByText("Tere!").className).toContain("text-ink-2");
    expect(screen.getByRole("listitem").className).toContain("text-ink-2");
  });

  it("keeps an open report in the normal ink colour", () => {
    renderRow(open);
    expect(screen.getByText("Tere!").className).not.toContain("text-ink-2");
    expect(screen.getByRole("listitem").className).not.toContain("text-ink-2");
  });
});
