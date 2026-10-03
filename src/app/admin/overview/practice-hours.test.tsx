// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PracticeHours } from "./practice-hours";

// The grid is browser only; here it is a stub so the panel's own text is what is tested.
vi.mock("./hours-grid-loader", () => ({ HoursGridLoader: () => <div data-testid="grid" /> }));

afterEach(cleanup);

describe("PracticeHours", () => {
  it("names the busiest weekday and hour", () => {
    render(
      <PracticeHours
        hours={[
          { weekday: 2, hour: 9, count: 3 },
          { weekday: 5, hour: 21, count: 7 },
        ]}
      />,
    );
    expect(screen.getByText("Busiest: Friday around 21:00.")).toBeTruthy();
  });

  it("picks the earliest weekday, then the earliest hour, on a tie", () => {
    render(
      <PracticeHours
        hours={[
          { weekday: 6, hour: 7, count: 5 },
          { weekday: 3, hour: 20, count: 5 },
          { weekday: 3, hour: 4, count: 5 },
        ]}
      />,
    );
    expect(screen.getByText("Busiest: Wednesday around 04:00.")).toBeTruthy();
  });

  it("says the times are local time", () => {
    render(<PracticeHours hours={[]} />);
    expect(screen.getByText("local time")).toBeTruthy();
  });

  it("shows no busiest line without sessions", () => {
    render(<PracticeHours hours={[]} />);
    expect(screen.getByRole("heading", { name: "When people practise" })).toBeTruthy();
    expect(screen.queryByText(/Busiest/)).toBeNull();
  });
});
