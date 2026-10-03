// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AdminContentPage from "./page";

// The chart loads in the browser only; here it draws nothing.
vi.mock("next/dynamic", () => ({ default: vi.fn(() => () => null) }));
vi.mock("../require-admin-page", () => ({ requireAdminPage: () => Promise.resolve() }));
vi.mock("@/server/admin/content-items", () => ({ itemsFor: () => new Map() }));
vi.mock("@/server/admin/content-quality", () => ({
  phraseErrorRates: () =>
    Promise.resolve([{ itemId: "u01-1-01", attempts: 8, wrong: 4, openReports: 1 }]),
  modeErrorRates: () =>
    Promise.resolve([
      { mode: "tiles", answers: 10, wrong: 1, wrongShare: 0.1 },
      { mode: "produce", answers: 0, wrong: 0, wrongShare: null },
      { mode: "cloze", answers: 5, wrong: 5, wrongShare: 1 },
      { mode: "dictate", answers: 2, wrong: 1, wrongShare: 0.5 },
    ]),
  reportsByCategory: () =>
    Promise.resolve([
      { category: "estonian", reports: 2 },
      { category: "translation", reports: 0 },
      { category: "audio", reports: 1 },
      { category: "bug", reports: 0 },
      { category: "other", reports: 0 },
    ]),
  lessonStarts: () => Promise.resolve([{ lessonId: "u01-1", users: 3 }]),
}));

afterEach(cleanup);

describe("AdminContentPage", () => {
  it("has one h1 and lists the panels in the phone order", async () => {
    render(await AdminContentPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Content",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Hardest phrases",
      "Wrong answers by exercise, 30 days",
      "Reports by kind, 30 days",
      "How far people got",
    ]);
  });
});
