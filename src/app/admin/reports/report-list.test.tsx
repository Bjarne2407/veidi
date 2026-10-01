// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReportList } from "./report-list";
import type { ReportRowProps } from "./report-row";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

const report: ReportRowProps = {
  id: "r-1",
  itemId: "c01-1-01",
  phrase: "Tere!",
  category: "estonian",
  note: "Missing the comma",
  context: { path: "/learn", appVersion: "abc123" },
  createdAt: "2026-01-04T10:00:00.000Z",
  resolvedAt: null,
};

describe("ReportList", () => {
  it("leaves the rows out of the server HTML", () => {
    expect(renderToString(<ReportList reports={[report]} />)).not.toContain("Missing the comma");
  });

  it("renders the rows in the browser", async () => {
    render(<ReportList reports={[report, { ...report, id: "r-2", note: "Wrong audio" }]} />);
    expect(await screen.findByText("Missing the comma")).toBeTruthy();
    expect(screen.getByText("Wrong audio")).toBeTruthy();
  });
});
