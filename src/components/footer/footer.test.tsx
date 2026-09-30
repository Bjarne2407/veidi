import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Footer } from "./footer";

describe("footer", () => {
  afterEach(cleanup);

  it("credits the audio and discloses the AI-written, unchecked phrases", () => {
    render(<Footer />);
    const text = document.querySelector("footer p")?.textContent ?? "";
    expect(text).toContain("Neurokõne (TartuNLP)");
    expect(text).toContain("written with AI help and checked automatically");
    expect(text).toContain("not by a native speaker");
    expect(text).toContain("Please report mistakes");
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
