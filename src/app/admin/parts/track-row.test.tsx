// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TrackRow } from "./track-row";

afterEach(cleanup);

const bar = (c: HTMLElement) => c.querySelector<HTMLElement>("[data-tone]")!;

describe("TrackRow", () => {
  it("shows the label and value and fills the bar to the share", () => {
    const { container } = render(<TrackRow label="Right" value="80%" share={0.8} />);
    expect(screen.getByText("Right")).toBeTruthy();
    expect(screen.getByText("80%")).toBeTruthy();
    expect(bar(container).style.width).toBe("80%");
    expect(bar(container).className).toContain("bg-brand");
  });

  it("uses the wrong colour and clamps the share", () => {
    const { container } = render(<TrackRow label="Wrong" value="x" share={1.4} tone="wrong" />);
    expect(bar(container).className).toContain("bg-wrong");
    expect(bar(container).style.width).toBe("100%");
  });
});
