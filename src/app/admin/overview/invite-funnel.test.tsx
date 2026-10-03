// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { InviteFunnel } from "./invite-funnel";

afterEach(cleanup);

const LABELS = [
  "Invited",
  "Started",
  "Lesson 1 done",
  "Saved",
  "Back next day",
  "Active after 7 days",
];

describe("InviteFunnel", () => {
  it("lists the stages with counts, bars as a share of Invited and the share of the step before", () => {
    render(
      <InviteFunnel
        funnel={{
          invited: 20,
          started: 10,
          lessonOneDone: 8,
          saved: 4,
          backNextDay: 2,
          activeAfter7Days: 1,
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "From invite to habit" })).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(6);
    const counts = ["20", "10", "8", "4", "2", "1"];
    items.forEach((item, i) => {
      expect(item.textContent).toContain(LABELS[i]);
      expect(item.textContent).toContain(counts[i]);
    });
    expect(items[0]?.textContent).not.toContain("of the step before");
    expect(items[1]?.textContent).toContain("50% of the step before");
    expect(items[2]?.textContent).toContain("80% of the step before");
    expect(items[3]?.textContent).toContain("50% of the step before");
    const widths = screen.getAllByTestId("funnel-bar").map((b) => b.style.width);
    expect(widths).toEqual(["100%", "50%", "40%", "20%", "10%", "5%"]);
  });

  it("shows 0% of the step before and an empty bar for a zero stage after a non-zero one", () => {
    render(
      <InviteFunnel
        funnel={{
          invited: 10,
          started: 6,
          lessonOneDone: 4,
          saved: 0,
          backNextDay: 0,
          activeAfter7Days: 0,
        }}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items[4]?.textContent).toContain("Back next day");
    expect(items[4]?.textContent).toContain("0% of the step before");
    expect(screen.getAllByTestId("funnel-bar")[4]?.style.width).toBe("0%");
  });

  it("shows 0% and empty bars when everything is zero", () => {
    const zero = {
      invited: 0,
      started: 0,
      lessonOneDone: 0,
      saved: 0,
      backNextDay: 0,
      activeAfter7Days: 0,
    };
    const { container } = render(<InviteFunnel funnel={zero} />);
    expect(container.textContent).not.toContain("NaN");
    const items = screen.getAllByRole("listitem");
    expect(items[1]?.textContent).toContain("0% of the step before");
    expect(screen.getAllByTestId("funnel-bar").map((b) => b.style.width)).toEqual(
      Array(6).fill("0%"),
    );
  });
});
