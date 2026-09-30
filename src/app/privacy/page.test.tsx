import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { env } from "@/server/env";

import PrivacyPage from "./page";

const sectionIds = [
  "controller",
  "purposes",
  "purpose-account",
  "purpose-login-codes",
  "purpose-learning",
  "purpose-security",
  "purpose-admin",
  "recipients",
  "us-transfer",
  "retention",
  "rights",
  "objection",
  "email-required",
  "automated-decisions",
  "cookies-storage",
];

describe("privacy page", () => {
  afterEach(cleanup);

  it("has every section id", () => {
    const { container } = render(<PrivacyPage />);
    for (const id of sectionIds) {
      expect(container.querySelector(`#${id}`), id).not.toBeNull();
    }
  });

  it("shows the operator name, address and email, with a mailto link in the objection block", () => {
    const name = env.OPERATOR_NAME ?? "{{OPERATOR_NAME}}";
    const address = env.OPERATOR_ADDRESS ?? "{{OPERATOR_ADDRESS}}";
    const email = env.CONTACT_EMAIL ?? "{{CONTACT_EMAIL}}";
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).toContain(name);
    expect(container.textContent).toContain(address);
    const link = container.querySelector("#objection")?.parentElement?.querySelector("a");
    expect(link?.getAttribute("href")).toBe(`mailto:${email}`);
  });

  it("keeps the Art. 21 objection out of the rights list and right after it", () => {
    const { container } = render(<PrivacyPage />);
    const heading = container.querySelector("#objection");
    expect(heading?.closest("ul")).toBeNull();
    const list = container.querySelector("#rights")?.parentElement?.querySelector("ul");
    expect(list?.textContent).not.toContain("Art. 21");
    expect(list?.nextElementSibling?.contains(heading)).toBe(true);
  });

  it("names the app buttons Download my data and Delete my account", () => {
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).toContain('"Download my data"');
    expect(container.textContent).toContain('"Delete my account"');
    expect(container.textContent).not.toContain("Delete my data");
  });

  it("names the four processors and no longer says three", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent;
    for (const name of ["Cloudflare", "Neon", "Brevo", "mailbox.org"]) {
      expect(text).toContain(name);
    }
    expect(text).not.toContain("three processors");
  });
});
