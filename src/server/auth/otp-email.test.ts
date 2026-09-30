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

  it("renders every line as visible text in a full html document", () => {
    const { html } = otpEmail("123456");
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("<title>Your Veidi code: 123456</title>");
    expect(html).toContain(
      "Someone asked to sign in to Veidi (veidi.app) with this email address.",
    );
    expect(html).toContain(">123456</p>");
    expect(html).toContain("Your code is");
    expect(html).toContain("It is valid for 10 minutes.");
    expect(html).toContain(
      "wasn&#39;t you, you can ignore this email. Nothing happens unless the code is entered.",
    );
  });

  it("leaves the footer out of html and text when no contact email is set", () => {
    const { html, text } = otpEmail("123456");
    expect(html).not.toContain("Veidi ·");
    expect(text).not.toContain("Veidi ·");
  });

  it("renders the escaped footer when a contact email is set", () => {
    expect(otpEmail("123456", "a&b@example.com").html).toContain("Veidi · a&amp;b@example.com");
  });

  it("escapes the code in html", () => {
    expect(otpEmail("<b>").html).not.toContain("<b>");
  });

  it("has no links, images, urls, stylesheets or scripts", () => {
    const { html } = otpEmail("123456", "hello@example.com");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("<a>");
    expect(html).not.toContain("<img");
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toContain("<link");
    expect(html).not.toContain("<script");
  });

  it("shows the same words in the html body as in the text part", () => {
    const { html, text } = otpEmail("123456", "hello@example.com");
    const body = html.slice(html.indexOf("<body"));
    const visible = body
      .replaceAll(/<[^>]+>/g, " ")
      .replaceAll("&nbsp;", " ")
      .replaceAll("&#39;", "'")
      .replaceAll("&amp;", "&");
    const words = (value: string) => value.split(/\s+/).filter(Boolean);
    expect(words(visible)).toEqual(words(text));
  });
});
