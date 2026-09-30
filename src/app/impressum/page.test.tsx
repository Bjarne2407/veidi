import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { env } from "@/server/env";

import ImpressumPage from "./page";

describe("impressum page", () => {
  afterEach(cleanup);

  it("shows the operator name, address and email, or their placeholders", () => {
    const name = env.OPERATOR_NAME ?? "{{OPERATOR_NAME}}";
    const address = env.OPERATOR_ADDRESS ?? "{{OPERATOR_ADDRESS}}";
    const email = env.CONTACT_EMAIL ?? "{{CONTACT_EMAIL}}";
    render(<ImpressumPage />);
    expect(screen.getAllByText(name).length).toBe(2);
    expect(screen.getAllByText(address).length).toBe(2);
    expect(screen.getByRole("link", { name: email }).getAttribute("href")).toBe(`mailto:${email}`);
  });

  it("links to the privacy policy", () => {
    render(<ImpressumPage />);
    expect(screen.getByRole("link", { name: "privacy policy" }).getAttribute("href")).toBe(
      "/privacy",
    );
  });
});
