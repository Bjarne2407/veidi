import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendMail } from "@/server/mail";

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
