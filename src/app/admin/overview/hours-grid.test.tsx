// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { HoursGrid } from "./hours-grid";

afterEach(cleanup);

describe("HoursGrid", () => {
  it("draws 7 rows of 24 cells and shades each by its share of the busiest", () => {
    const { container } = render(
      <HoursGrid
        hours={[
          { weekday: 5, hour: 21, count: 8 },
          { weekday: 1, hour: 8, count: 4 },
          { weekday: 2, hour: 9, count: 1 },
        ]}
      />,
    );
    expect(container.querySelectorAll("[data-level]")).toHaveLength(168);
    const level = (title: string) =>
      Array.from(container.querySelectorAll("[title]"))
        .find((el) => el.getAttribute("title") === title)
        ?.getAttribute("data-level");
    expect(level("Fri 21:00\n8 sessions")).toBe("4");
    expect(level("Mon 08:00\n4 sessions")).toBe("2");
    expect(level("Tue 09:00\n1 session")).toBe("1");
    expect(level("Sun 00:00\n0 sessions")).toBe("0");
  });
});
