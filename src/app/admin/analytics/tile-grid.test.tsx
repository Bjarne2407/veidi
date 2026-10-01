// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TileGrid } from "./tile-grid";

afterEach(cleanup);

describe("TileGrid", () => {
  it("shows the five labels with their numbers", () => {
    render(
      <TileGrid
        tiles={{ users: 11, activeToday: 2, active7Days: 5, answersToday: 340, openReports: 0 }}
      />,
    );
    const want: [string, string][] = [
      ["Users", "11"],
      ["Active today", "2"],
      ["Active 7 days", "5"],
      ["Answers today", "340"],
      ["Open reports", "0"],
    ];
    for (const [label, value] of want) {
      const tile = screen.getByText(label).parentElement;
      expect(tile && within(tile).getByRole("definition").textContent).toBe(value);
    }
  });
});
