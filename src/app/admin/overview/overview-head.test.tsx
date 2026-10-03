// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { OverviewHead } from "./overview-head";

afterEach(cleanup);

describe("OverviewHead", () => {
  it("shows the title and the load time in the browser's zone", () => {
    render(<OverviewHead loadedAt="2026-10-30T14:32:00Z" />);
    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeTruthy();
    expect(screen.getByText(/^Friday 30 October, \d\d:\d\d$/)).toBeTruthy();
  });
});
