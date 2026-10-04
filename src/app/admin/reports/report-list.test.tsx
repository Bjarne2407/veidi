// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReportList } from "./report-list";
import { groupsOf, report } from "./test-reports";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

const groups = groupsOf([
  report({ itemId: "u03-1-04", createdAt: "2026-10-03T07:00:00.000Z" }),
  report({ itemId: "u03-1-04", createdAt: "2026-10-03T06:00:00.000Z" }),
  report({
    itemId: "u06-3-02",
    createdAt: "2026-10-03T08:00:00.000Z",
    resolvedAt: "2026-10-03T08:30:00.000Z",
  }),
]);

const titles = () =>
  within(screen.getByTestId("group-list"))
    .getAllByRole("button")
    .map((b) => b.querySelector("[lang]")?.textContent);

describe("ReportList", () => {
  it("has its own h1 and tabs with the group counts, starting on Open", async () => {
    render(<ReportList groups={groups} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Reports");
    expect(screen.getByRole("button", { name: "Open 1" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByRole("button", { name: "Resolved 1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "All" })).toBeTruthy();
    // Two open reports on one item are one row with "2 reports".
    expect(await screen.findByText("2 reports")).toBeTruthy();
    expect(titles()).toEqual(["Kas sa räägid eesti keelt?"]);
  });

  it("switches to the resolved groups and to All with the open ones first", async () => {
    render(<ReportList groups={groups} />);
    await screen.findByTestId("group-list");
    fireEvent.click(screen.getByRole("button", { name: "Resolved 1" }));
    expect(titles()).toEqual(["Palun üks kohv piimaga."]);
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(titles()).toEqual(["Kas sa räägid eesti keelt?", "Palun üks kohv piimaga."]);
  });

  it("says what is missing on each empty tab", async () => {
    const { unmount } = render(<ReportList groups={[]} />);
    expect(await screen.findByText("No open reports.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Resolved 0" }));
    expect(screen.getByText("No resolved reports.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByText("No reports yet.")).toBeTruthy();
    unmount();
  });

  it("says No resolved reports. when only open ones exist", async () => {
    render(<ReportList groups={groups.filter((g) => !g.resolved)} />);
    await screen.findByTestId("group-list");
    fireEvent.click(screen.getByRole("button", { name: "Resolved 0" }));
    expect(screen.getByText("No resolved reports.")).toBeTruthy();
  });
});
