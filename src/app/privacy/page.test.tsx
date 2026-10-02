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
  "purpose-retention-warning",
  "purpose-bans",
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

  it("gives the retention warning mail and bans a purpose entry with Art. 6(1)(f)", () => {
    const { container } = render(<PrivacyPage />);
    const warning = container.querySelector("#purpose-retention-warning")?.nextElementSibling
      ?.textContent;
    const bans = container.querySelector("#purpose-bans")?.nextElementSibling?.textContent;
    expect(warning).toContain("warning");
    expect(warning).toContain("two weeks");
    expect(warning).toContain("Art. 6(1)(f)");
    expect(bans).toContain("ban flag");
    expect(bans).toContain("reason");
    expect(bans).toContain("Art. 6(1)(f)");
  });

  it("lists the last sign-in, retention warning, ban flag and session times as account data, without IP address or user agent", () => {
    const { container } = render(<PrivacyPage />);
    const account = container.querySelector("#purpose-account")?.nextElementSibling?.textContent;
    expect(account).toContain("last sign-in");
    expect(account).toContain("retention warning");
    expect(account).toContain("ban flag");
    expect(account).toContain("session");
    expect(account).toContain("created, last used, expiry");
    expect(account).not.toContain("IP address");
    expect(account).not.toContain("user agent");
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

  it("names the retention warning and bans among the legitimate-interest purposes you can object to", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.querySelector("#objection")?.nextElementSibling?.textContent;
    expect(text).toContain("abuse prevention, statistics, reports, the retention warning and bans");
  });

  it("names the app buttons Download my data and Delete my account", () => {
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).toContain('"Download my data"');
    expect(container.textContent).toContain('"Delete my account"');
    expect(container.textContent).not.toContain("Delete my data");
  });

  it("says what Download my data holds and what it leaves out", () => {
    const { container } = render(<PrivacyPage />);
    const paragraphs = container.querySelector("#rights")?.parentElement?.querySelectorAll("p");
    const text =
      Array.from(paragraphs ?? []).find((p) => p.textContent.includes("Download my data"))
        ?.textContent ?? "";
    const cut = text.indexOf("It leaves out");
    const first = text.slice(0, cut);
    const second = text.slice(cut);
    const leftOut = [
      "abuse counters",
      "pending codes",
      "provider logs",
      "last sign-in",
      "retention warning",
      "ban flag",
    ];
    expect(cut).toBeGreaterThan(0);
    expect(text).not.toContain("all your data");
    expect(text).toContain("two days");
    expect(text).toContain("about a day");
    expect(text).not.toContain("about an hour");
    expect(first).toContain("invite link");
    expect(first).toMatch(/account.*settings.*events.*reports.*sessions/);
    for (const phrase of leftOut) {
      expect(first, phrase).not.toContain(phrase);
      expect(second, phrase).toContain(phrase);
    }
  });

  it("says abuse counters are pseudonymized and deleted within two days, in the security purpose and the retention list", () => {
    const sentence =
      "Abuse counters hold a pseudonymized form of the email address and network, deleted within two days";
    const { container } = render(<PrivacyPage />);
    const security = container.querySelector("#purpose-security")?.nextElementSibling?.textContent;
    const items = container.querySelector("#retention")?.parentElement?.querySelectorAll("li");
    const retention = Array.from(items ?? []).find((li) =>
      li.textContent.startsWith("Abuse counters"),
    )?.textContent;
    expect(security).toContain(sentence);
    expect(security).not.toContain("pseudonymised");
    expect(security).not.toContain("deleted after about an hour");
    expect(retention).toContain(sentence);
    expect(retention).not.toContain("pseudonymised");
    expect(retention).not.toContain("deleted after about an hour");
  });

  it("says what happens to an address that asks for a code and never signs up", () => {
    const { container } = render(<PrivacyPage />);
    const items = container.querySelector("#retention")?.parentElement?.querySelectorAll("li");
    const item = Array.from(items ?? []).find((li) =>
      li.textContent.startsWith("If you ask for a code and never sign up"),
    )?.textContent;
    expect(item).toContain("about a day");
    expect(item).toContain("two days");
    expect(item).toContain("1 month");
  });

  it("names the four processors and no longer says three", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent;
    for (const name of ["Cloudflare", "Neon", "Brevo", "mailbox.org"]) {
      expect(text).toContain(name);
    }
    expect(text).not.toContain("three processors");
  });

  it("names the install and sign-in storage keys and promises no clearing on log out or delete", () => {
    const { container } = render(<PrivacyPage />);
    const section = container.querySelector("#cookies-storage")?.parentElement?.textContent;
    expect(section).toContain("veidi.installShown");
    expect(section).toContain("better-auth.message");
    expect(section ?? "").not.toMatch(/log(ging)? out|delet/i);
  });

  it("shows the date of the last wording change", () => {
    const { container } = render(<PrivacyPage />);
    const line = Array.from(container.querySelectorAll("p")).find((p) =>
      p.textContent.startsWith("Last updated"),
    )?.textContent;
    expect(line).toBe("Last updated October 2, 2026");
  });
});
