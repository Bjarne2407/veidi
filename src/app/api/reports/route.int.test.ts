import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { postReportResponseSchema } from "@/contracts/api";
import { auth } from "@/server/auth";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { report } from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";
import { MAX_REPORTS_PER_DAY } from "@/server/reports";
import { resetDatabase } from "@/test/db";

import { POST } from "./route";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

async function userWithCookie(id: string, email: string) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({ id, name: id, email }, { method: "admin" });
  const created = await ctx.internalAdapter.createSession(user.id, false);
  const signature = await makeSignature(created.token, ctx.secret);
  const value = encodeURIComponent(`${created.token}.${signature}`);
  return { user, cookie: `${ctx.authCookies.sessionToken.name}=${value}` };
}

function valid(overrides: Record<string, unknown> = {}) {
  return {
    itemId: "w-tere",
    category: "estonian",
    note: "Should be <b>tere</b> & more",
    context: { mode: "produce", answer: "tere", path: "/lesson", appVersion: "1.0.0" },
    ...overrides,
  };
}

function post(cookie: string | undefined, body: unknown) {
  return POST(
    new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/reports", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    env.OPERATOR_EMAIL = "ops@example.com";
    env.BETTER_AUTH_URL = "https://veidi.example";
    vi.mocked(sendMail).mockReset().mockResolvedValue(undefined);
  });

  it("answers 401 without a session", async () => {
    const res = await post(undefined, valid());
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it.each([
    ["bad JSON", "{nope"],
    ["an unknown category", valid({ category: "spam" })],
    ["a note of 1001 characters", valid({ note: "x".repeat(1001) })],
    ["an extra field", valid({ userId: "someone-else" })],
  ])("answers 400 on %s and stores nothing", async (_name, body) => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const res = await post(cookie, body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    expect(await db.select().from(report)).toHaveLength(0);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("stores the report for the session user and returns its id", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const res = await post(cookie, valid());
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const { id } = postReportResponseSchema.parse(await res.json());
    const [row] = await db.select().from(report).where(eq(report.id, id));
    expect(row).toMatchObject({
      userId: "u1",
      itemId: "w-tere",
      category: "estonian",
      note: "Should be <b>tere</b> & more",
      context: { mode: "produce", answer: "tere", path: "/lesson", appVersion: "1.0.0" },
      resolvedAt: null,
    });
  });

  it("accepts a report without an item", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const res = await post(cookie, valid({ itemId: null, category: "bug" }));
    expect(res.status).toBe(200);
    const [row] = await db.select().from(report);
    expect(row?.itemId).toBeNull();
  });

  it("mails the operator a notification with the report id and the admin link", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const { id } = postReportResponseSchema.parse(await (await post(cookie, valid())).json());
    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = vi.mocked(sendMail).mock.calls[0]?.[0];
    expect(mail?.to).toBe("ops@example.com");
    expect(mail?.subject).toBe("New report");
    expect(mail?.text).toBe(`New report ${id}, see https://veidi.example/admin`);
    expect(mail?.html).toContain(id);
    expect(mail?.html).toContain("https://veidi.example/admin");
  });

  it("keeps report content and reporter data out of the mail", async () => {
    const { cookie } = await userWithCookie("reporter-id-7", "reporter7@example.com");
    const res = await post(
      cookie,
      valid({
        itemId: "w-zqxitem",
        category: "translation",
        note: "zqxnote <b>zqxbold</b>",
        context: {
          mode: "cloze",
          answer: "zqxanswer",
          path: "/zqxpath",
          appVersion: "zqxversion",
        },
      }),
    );
    const { id } = postReportResponseSchema.parse(await res.json());
    const mail = vi.mocked(sendMail).mock.calls[0]?.[0];
    const sent = `${mail?.subject}\n${mail?.text}\n${mail?.html}`;
    expect(sent).toContain(id);
    for (const secret of [
      "zqx",
      "translation",
      "cloze",
      "reporter-id-7",
      "reporter7@example.com",
    ]) {
      expect(sent).not.toContain(secret);
    }
  });

  it("still answers 200 and keeps the row when the mail throws", async () => {
    vi.mocked(sendMail).mockRejectedValue(new Error("Brevo rejected the mail: HTTP 500"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const res = await post(cookie, valid());
    expect(res.status).toBe(200);
    const { id } = postReportResponseSchema.parse(await res.json());
    expect(await db.select().from(report).where(eq(report.id, id))).toHaveLength(1);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it("skips the mail when OPERATOR_EMAIL is unset", async () => {
    env.OPERATOR_EMAIL = undefined;
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const res = await post(cookie, valid());
    expect(res.status).toBe(200);
    expect(sendMail).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalled();
    info.mockRestore();
    expect(await db.select().from(report)).toHaveLength(1);
  });

  describe("rate limit", () => {
    const row = (userId: string, createdAt: Date) => ({
      userId,
      category: "bug",
      note: "n",
      context: { path: "/", appVersion: "1" },
      createdAt,
    });
    const rows = (userId: string, hoursAgo: number) =>
      Array.from({ length: MAX_REPORTS_PER_DAY }, () =>
        row(userId, new Date(Date.now() - hoursAgo * 3600_000)),
      );

    it("answers 429 on the 21st report within 24 hours and stores nothing", async () => {
      const { cookie } = await userWithCookie("u1", "u1@example.com");
      await db.insert(report).values(rows("u1", 1));
      const res = await post(cookie, valid());
      expect(res.status).toBe(429);
      expect(await res.json()).toEqual({ error: "rate_limited" });
      expect(await db.select().from(report)).toHaveLength(MAX_REPORTS_PER_DAY);
      expect(sendMail).not.toHaveBeenCalled();
    });

    it("does not count reports older than 24 hours", async () => {
      const { cookie } = await userWithCookie("u1", "u1@example.com");
      await db.insert(report).values(rows("u1", 25));
      expect((await post(cookie, valid())).status).toBe(200);
    });

    it("counts per user", async () => {
      await userWithCookie("u2", "u2@example.com");
      const { cookie } = await userWithCookie("u1", "u1@example.com");
      await db.insert(report).values(rows("u2", 1));
      expect((await post(cookie, valid())).status).toBe(200);
    });
  });
});
