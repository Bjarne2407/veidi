import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import ClosedPage, { metadata } from "./page";

describe("closed beta page", () => {
  afterEach(cleanup);

  it("says this is a closed beta", () => {
    render(<ClosedPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("This is a closed beta");
  });

  it("links Log in to the log-in screen", () => {
    render(<ClosedPage />);
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe(
      "/save?mode=login",
    );
  });

  it("is marked noindex and nofollow", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
