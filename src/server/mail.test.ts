import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { retentionWarningMail, sendMail } from "@/server/mail";

const envMock = vi.hoisted(() => ({
  BREVO_API_KEY: undefined as string | undefined,
  MAIL_FROM: "Veidi <hello@veidi.app>",
}));
vi.mock("@/server/env", () => ({ env: envMock }));

const mail = {
  to: "ann@example.com",
  subject: "Your code",
  text: "Code: 123456",
  html: "<p>Code: 123456</p>",
};

describe("sendMail", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    envMock.BREVO_API_KEY = "xkeysib-secret";
    envMock.MAIL_FROM = "Veidi <hello@veidi.app>";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts the mail to Brevo with the api key and a split sender", async () => {
    fetchMock.mockResolvedValue(new Response('{"messageId":"m1"}', { status: 201 }));
    await sendMail(mail);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      "api-key": "xkeysib-secret",
      "content-type": "application/json",
      accept: "application/json",
    });
    expect(JSON.parse(init.body as string)).toEqual({
      sender: { name: "Veidi", email: "hello@veidi.app" },
      to: [{ email: "ann@example.com", contactPixelTrackingConsent: false }],
      subject: "Your code",
      textContent: "Code: 123456",
      htmlContent: "<p>Code: 123456</p>",
    });
  });

  it("asks Brevo to anonymize open tracking for the recipient", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));
    await sendMail(mail);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as {
      to: { contactPixelTrackingConsent?: boolean }[];
    };
    expect(body.to[0]?.contactPixelTrackingConsent).toBe(false);
  });

  it("accepts a bare address as sender", async () => {
    envMock.MAIL_FROM = "hello@veidi.app";
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));
    await sendMail(mail);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((JSON.parse(init.body as string) as { sender: unknown }).sender).toEqual({
      email: "hello@veidi.app",
    });
  });

  it("rejects with the status but not the key when Brevo answers non-2xx", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 401 }));
    const failure = await sendMail(mail).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toContain("401");
    expect((failure as Error).message).not.toContain("xkeysib-secret");
  });

  it("logs the mail and does not call fetch without a key", async () => {
    envMock.BREVO_API_KEY = undefined;
    const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await sendMail(mail);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    const line = String(log.mock.calls[0]?.[0]);
    expect(line).toContain("ann@example.com");
    expect(line).toContain("Code: 123456");
  });
});

describe("retentionWarningMail", () => {
  const DELETION_DATE = new Date("2026-10-15T12:00:00.000Z");
  const SENTENCE =
    "You haven't practiced in almost a year, so we'll delete your account and progress on October 15, 2026. To keep it, just log in once before then. Nothing else to do. Head aega!";

  it("has the fixed subject, also as the html title", () => {
    const { subject, html } = retentionWarningMail(DELETION_DATE);
    expect(subject).toBe("Your Veidi account will be deleted in 2 weeks");
    expect(html).toContain("<title>Your Veidi account will be deleted in 2 weeks</title>");
  });

  it("is one paragraph with the deletion date filled in", () => {
    expect(retentionWarningMail(DELETION_DATE).text).toBe(`${SENTENCE}\n`);
  });

  it("carries the same sentence in the html, escaped, in the code mail's shell", () => {
    const { html } = retentionWarningMail(DELETION_DATE, "hello@veidi.app");
    const paragraphs = [...html.matchAll(/<p [^>]*>([^<]*)<\/p>/g)].map((match) => match[1]);
    expect(paragraphs).toEqual([SENTENCE.replaceAll("'", "&#39;"), "Veidi · hello@veidi.app"]);
    expect(html).not.toContain("haven't");
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("max-width:480px;");
    expect(html).toContain("background-color:#4568CF;");
  });

  it("has no link, image or script", () => {
    const { text, html } = retentionWarningMail(DELETION_DATE, "hello@veidi.app");
    expect(html).not.toMatch(/<a[\s>]|<img|<script|href=|src=|https?:/i);
    expect(text).not.toMatch(/https?:/i);
  });

  it("ends with the contact address when there is one", () => {
    const { text, html } = retentionWarningMail(DELETION_DATE, "hello@veidi.app");
    expect(text).toBe(`${SENTENCE}\n\nVeidi · hello@veidi.app\n`);
    expect(html).toContain(">Veidi · hello@veidi.app</p>");
  });

  it("leaves the footer out without a contact address", () => {
    const { text, html } = retentionWarningMail(DELETION_DATE);
    expect(text).not.toContain("Veidi ·");
    expect(html).not.toContain("Veidi ·");
    expect(html.match(/<p /g)).toHaveLength(1);
  });

  it("escapes the footer for html and leaves it as it is in the text", () => {
    const { text, html } = retentionWarningMail(DELETION_DATE, '<b>"a"&b</b>@example.com');
    expect(text).toContain('Veidi · <b>"a"&b</b>@example.com');
    expect(html).toContain("Veidi · &lt;b&gt;&quot;a&quot;&amp;b&lt;/b&gt;@example.com");
    expect(html).not.toContain("<b>");
  });

  it("names the day in UTC, whatever the hour", () => {
    const lateEvening = retentionWarningMail(new Date("2026-10-15T23:59:59.999Z"));
    const earlyMorning = retentionWarningMail(new Date("2026-10-15T00:00:00.000Z"));
    const nextDay = retentionWarningMail(new Date("2026-10-16T00:00:00.000Z"));
    expect(lateEvening.text).toContain("progress on October 15, 2026. To keep");
    expect(earlyMorning.text).toContain("progress on October 15, 2026. To keep");
    expect(nextDay.text).toContain("progress on October 16, 2026. To keep");
  });
});
