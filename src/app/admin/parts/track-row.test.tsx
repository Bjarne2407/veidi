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

describe("TrackRow emphasis", () => {
  it("bolds the label by default and the value when asked", () => {
    const { rerender } = render(<TrackRow label="Typing" value="27%" share={0.27} />);
    expect(screen.getByText("Typing").className).toContain("font-semibold");
    expect(screen.getByText("27%").className).not.toContain("font-bold");
    rerender(<TrackRow label="Typing" value="27%" share={0.27} emphasis="value" />);
    expect(screen.getByText("Typing").className).not.toContain("font-semibold");
    expect(screen.getByText("27%").className).toContain("font-bold");
  });
});

describe("TrackRow note", () => {
  it("shows the note after the value and leaves it out otherwise", () => {
    render(<TrackRow label="Typing" value="27%" note="2310 answers" share={0.27} />);
    expect(screen.getByText("2310 answers")).toBeTruthy();
    cleanup();
    const { container } = render(<TrackRow label="Typing" value="27%" share={0.27} />);
    expect(container.textContent).toBe("Typing27%");
  });

  it("keeps the note regular with proportional figures under a bold value", () => {
    render(
      <TrackRow label="Typing" value="27%" note="2,310 answers" share={0.27} emphasis="value" />,
    );
    const note = screen.getByText("2,310 answers");
    expect(note.className).toContain("font-normal");
    expect(note.className).toContain("normal-nums");
  });
});
