// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DayCell } from "./day-cell";

afterEach(cleanup);

describe("DayCell", () => {
  it("is plain paper at level 0 and full brand at level 4", () => {
    const a = render(<DayCell level={0} />).container.firstElementChild as HTMLElement;
    expect(a.getAttribute("data-level")).toBe("0");
    expect(a.getAttribute("style")).toContain("var(--brand) 0%");
    cleanup();
    const b = render(<DayCell level={4} title="14 min" />).container
      .firstElementChild as HTMLElement;
    expect(b.getAttribute("style")).toContain("var(--brand) 100%");
    expect(b.getAttribute("title")).toBe("14 min");
  });
});
