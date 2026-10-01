// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Funnel } from "./funnel";

afterEach(cleanup);

const LABELS = [
  "Invited",
  "Started",
  "Lesson 1 done",
  "Saved",
  "Back next day",
  "Active after 7 days",
];

describe("Funnel", () => {
  it("lists the six stages in order with their counts", () => {
    render(
      <Funnel
        funnel={{
          invited: 10,
          started: 8,
          lessonOneDone: 6,
          saved: 4,
          backNextDay: 2,
          activeAfter7Days: 1,
        }}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(6);
    const counts = ["10", "8", "6", "4", "2", "1"];
    items.forEach((item, i) => {
      expect(item.textContent).toContain(LABELS[i]);
      expect(item.textContent).toContain(counts[i]);
    });
    expect(items[1]?.textContent).toContain("80%");
  });

  it("renders zero invited without NaN", () => {
    const zero = {
      invited: 0,
      started: 0,
      lessonOneDone: 0,
      saved: 0,
      backNextDay: 0,
      activeAfter7Days: 0,
    };
    const { container } = render(<Funnel funnel={zero} />);
    expect(container.textContent).not.toContain("NaN");
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
  });
});
