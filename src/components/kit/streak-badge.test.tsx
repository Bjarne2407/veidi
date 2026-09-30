// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { StreakBadge } from "./streak-badge";

afterEach(cleanup);

describe("StreakBadge", () => {
  it("shows the day count and names it for screen readers", () => {
    render(<StreakBadge days={4} petals={4} />);
    expect(screen.getByLabelText("4-day streak").textContent).toBe("4");
  });

  it("passes petals through independently of the day count", () => {
    const { container } = render(<StreakBadge days={9} petals={3} />);
    expect(container.querySelectorAll("[data-petal='filled']")).toHaveLength(3);
  });
});
