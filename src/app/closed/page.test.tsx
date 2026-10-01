import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CREDIT_TEXT } from "@/components/footer/credit";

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

  it("links Privacy and Impressum at the bottom, without credit or disclaimer", () => {
    render(<ClosedPage />);
    expect(screen.getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/privacy");
    expect(screen.getByRole("link", { name: "Impressum" }).getAttribute("href")).toBe("/impressum");
    expect(screen.queryByText(CREDIT_TEXT)).toBeNull();
    expect(screen.queryByText(/written with AI help/)).toBeNull();
  });

  it("is marked noindex and nofollow", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
