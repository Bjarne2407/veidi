// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SoundPairTile } from "./sound-pair-tile";

afterEach(cleanup);

describe("sound pair tile", () => {
  it("calls onPlay when the tile is tapped", () => {
    const onPlay = vi.fn();
    render(<SoundPairTile et="kõrv" en="ear" playing={false} onPlay={onPlay} />);
    fireEvent.click(screen.getByRole("button", { name: "Play kõrv ear" }));
    expect(onPlay).toHaveBeenCalledOnce();
  });

  it("renders a word without audio as plain text with no button", () => {
    render(<SoundPairTile et="kõrv" en="ear" playing={false} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("kõrv")).toBeTruthy();
    expect(screen.getByText("ear")).toBeTruthy();
    expect(screen.queryByText("Play")).toBeNull();
  });
});
