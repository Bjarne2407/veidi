// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TimeAgoText } from "./time-ago-text";

afterEach(cleanup);

describe("TimeAgoText", () => {
  it("shows how long ago as a time element carrying the instant", () => {
    render(<TimeAgoText at="2026-10-03T11:48:00Z" now={Date.parse("2026-10-03T12:00:00Z")} />);
    const el = screen.getByText("12 min ago");
    expect(el.tagName).toBe("TIME");
    expect(el.getAttribute("dateTime")).toBe("2026-10-03T11:48:00Z");
  });
});
