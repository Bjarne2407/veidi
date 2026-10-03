// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AdminOverviewPage from "./page";

// The chart and hours grid load in the browser only; here they draw nothing.
vi.mock("next/dynamic", () => ({ default: vi.fn(() => () => null) }));
vi.mock("./require-admin-page", () => ({ requireAdminPage: () => Promise.resolve() }));
vi.mock("@/server/admin/analytics", () => ({
  analyticsFunnel: () => Promise.resolve([]),
}));
vi.mock("@/server/admin/content-items", () => ({ itemsFor: () => new Map() }));
vi.mock("@/server/admin/content-quality", () => ({
  lessonStarts: () => Promise.resolve([]),
  phraseErrorRates: () => Promise.resolve([]),
}));
vi.mock("@/server/admin/overview-daily", () => ({ dailyOverview: () => Promise.resolve([]) }));
vi.mock("@/server/admin/overview-people", () => ({
  peopleOverview: () =>
    Promise.resolve({ total: 0, active: 0, new: 0, guests: 0, saved: 0, invited: 0 }),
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
});
