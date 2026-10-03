// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AdminOverviewPage from "./page";

// The chart and hours grid load in the browser only; here they draw nothing.
vi.mock("next/dynamic", () => ({ default: vi.fn(() => () => null) }));
vi.mock("./require-admin-page", () => ({ requireAdminPage: () => Promise.resolve() }));
vi.mock("@/server/admin/analytics", () => ({
  analyticsFunnel: () =>
    Promise.resolve({
      invited: 0,
      started: 0,
      lessonOneDone: 0,
      saved: 0,
      backNextDay: 0,
      activeAfter7Days: 0,
    }),
}));
vi.mock("@/server/admin/content-items", () => ({ itemsFor: () => new Map() }));
vi.mock("@/server/admin/content-quality", () => ({
  lessonStarts: () => Promise.resolve([]),
  phraseErrorRates: () => Promise.resolve([]),
}));
vi.mock("@/server/admin/overview-daily", () => ({
  dailyOverview: () =>
    Promise.resolve(
      Array.from({ length: 30 }, (_, i) => ({
        day: `2026-09-${String(i + 1).padStart(2, "0")}`,
        people: i,
        right: i * 2,
        wrong: i % 3,
        minutes: i + 1,
      })),
    ),
}));
vi.mock("@/server/admin/overview-people", () => ({
  peopleOverview: () =>
    Promise.resolve({
      total: 20,
      joinedThisWeek: 3,
      running: Array.from({ length: 14 }, (_, i) => i + 6),
    }),
  newestInvites: () => Promise.resolve([]),
}));
vi.mock("@/server/admin/overview-sessions", () => ({
  practiceHours: () => Promise.resolve([]),
  latestSessions: () => Promise.resolve([]),
}));
vi.mock("@/server/admin/reports", () => ({ listReports: () => Promise.resolve([]) }));

afterEach(cleanup);

describe("AdminOverviewPage", () => {
  it("lists the panels in the phone order", async () => {
    render(await AdminOverviewPage());
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      "Open reports",
      "Answers a day, 30 days",
      "Latest sessions",
      "From invite to habit",
      "When people practise",
      "How far people got",
      "Hardest phrases",
      "Invites",
    ]);
  });

  it("puts the tiles before the open reports", async () => {
    render(await AdminOverviewPage());
    const tile = screen.getByText("Active today");
    const reports = screen.getByRole("heading", { name: "Open reports" });
    expect(tile.compareDocumentPosition(reports) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
