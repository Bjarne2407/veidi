import { describe, expect, it } from "vitest";

import { otpEmail } from "./otp-email";

const LINES = [
  "Someone asked to sign in to Veidi (veidi.app) with this email address.",
  "Your code is 123456",
  "It is valid for 10 minutes.",
  "If this wasn't you, you can ignore this email. Nothing happens unless the code is entered.",
];

describe("otpEmail", () => {
  it("puts the code in the subject", () => {
    expect(otpEmail("123456").subject).toBe("Your Veidi code: 123456");
  });

  it("writes the lines as paragraphs with no footer when no contact email is set", () => {
    expect(otpEmail("123456").text).toBe(`${LINES.join("\n\n")}\n`);
  });

  it("adds the footer paragraph when a contact email is set", () => {
    expect(otpEmail("123456", "hello@example.com").text).toBe(
      `${LINES.join("\n\n")}\n\nVeidi · hello@example.com\n`,
    );
  });

  it("renders each line as a paragraph with the code in strong and no footer when unset", () => {
    const { html } = otpEmail("123456");
    expect(html).toContain(
      "<p>Someone asked to sign in to Veidi (veidi.app) with this email address.</p>",
    );
    expect(html).toContain("<p>Your code is <strong>123456</strong></p>");
    expect(html).toContain("<p>It is valid for 10 minutes.</p>");
    expect(html).toContain(
      "wasn&#39;t you, you can ignore this email. Nothing happens unless the code is entered.</p>",
    );
    expect(html).not.toContain("Veidi ·");
  });

  it("renders the escaped footer when a contact email is set", () => {
    expect(otpEmail("123456", "a&b@example.com").html).toContain(
      "<p>Veidi · a&amp;b@example.com</p>",
    );
  });

  it("adds no links", () => {
    expect(otpEmail("123456", "hello@example.com").html).not.toContain("<a");
  });
});
