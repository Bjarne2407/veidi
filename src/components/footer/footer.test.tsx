import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CREDIT_TEXT, CREDIT_URL, DISCLAIMER } from "@/components/footer/credit";

import { Footer } from "./footer";

describe("footer", () => {
  afterEach(cleanup);

  it("credits the audio and discloses the AI-written, unchecked phrases", () => {
    render(<Footer />);
    expect(screen.getByRole("link", { name: CREDIT_TEXT }).getAttribute("href")).toBe(CREDIT_URL);
    expect(document.querySelector("footer p")?.textContent).toContain(DISCLAIMER);
  });

  it("links to the privacy policy and the impressum", () => {
    render(<Footer />);
    expect(screen.getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/privacy");
    expect(screen.getByRole("link", { name: "Impressum" }).getAttribute("href")).toBe("/impressum");
  });

  it("renders the feedback slot first when passed", () => {
    render(<Footer feedback={<button type="button">Report a mistake</button>} />);
    const nav = screen.getByRole("navigation", { name: "Legal" });
    expect(nav.firstElementChild?.textContent).toBe("Report a mistake");
    expect(nav.children.length).toBe(3);
  });

  it("renders only the two links when the slot is omitted", () => {
    render(<Footer />);
    expect(screen.getByRole("navigation", { name: "Legal" }).children.length).toBe(2);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
