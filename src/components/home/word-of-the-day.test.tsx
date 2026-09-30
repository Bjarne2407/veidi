// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { WordOfTheDay } from "./word-of-the-day";

afterEach(cleanup);

describe("WordOfTheDay", () => {
  it("shows a play button when there is a recording", () => {
    render(<WordOfTheDay et="pood" en="shop" unit={4} audioSrc="/audio/pood.mp3" />);
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Play slowly" })).toBeNull();
  });

  it("shows no play button without a recording", () => {
    render(<WordOfTheDay et="pood" en="shop" unit={4} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("pood")).toBeTruthy();
  });
});
