import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteAccountResponseSchema,
  errorResponseSchema,
  patchUserResponseSchema,
} from "@/contracts/api";
import {
  ADMIN_ID,
  adminRequest,
  expectGuardDenials,
  plainTextRequest,
  userWithCookie,
} from "@/server/admin/test-helpers";
import { auth } from "@/server/auth";
import { requireSession } from "@/server/auth/guard";
import { addressKeys } from "@/server/auth/rate-limit";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { event, rateLimit, report, session, user, verification } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { DELETE, PATCH } from "./route";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

const UNKNOWN_ID = "no-such-user";
const ORIGIN = "http://localhost:3000";

function patch(cookie: string | undefined, id: string, body: unknown) {
  return PATCH(adminRequest("PATCH", `${ORIGIN}/api/admin/users/${id}`, cookie, body), {
    params: Promise.resolve({ id }),
  });
}

function del(cookie: string | undefined, id: string) {
  return DELETE(adminRequest("DELETE", `${ORIGIN}/api/admin/users/${id}`, cookie), {
    params: Promise.resolve({ id }),
  });
}

async function userRow(id: string) {
  const [row] = await db.select().from(user).where(eq(user.id, id));
  return row;
}

async function sessionCount(userId: string) {
  return (await db.select().from(session).where(eq(session.userId, userId))).length;
}

async function seedActivity(userId: string) {
  await db.insert(event).values({
    id: randomUUID(),
    userId,
    at: new Date(),
    offsetMin: 0,
    kind: "time",
    ref: "session",
    data: { ms: 1000 },
  });
  await db.insert(report).values({
    userId,
    category: "bug",
    note: "x",
    context: { path: "/", appVersion: "v" },
  });
}

let requestCount = 0;

// Signs in with an emailed code, as the learner does. Returns the sign-in response.
async function signInWithCode(email: string): Promise<Response> {
  // The 60 s wait between two codes for one address is over (rate-limit.int.test.ts covers it).
  await db.delete(rateLimit).where(eq(rateLimit.key, (await addressKeys(email)).minute));
  requestCount += 1;
  const headers = {
    origin: ORIGIN,
    "content-type": "application/json",
    "cf-connecting-ip": `10.1.0.${requestCount}`,
  };
  vi.mocked(sendMail).mockClear();
  const sent = await auth.handler(
    new Request(`${ORIGIN}/api/auth/email-otp/send-verification-otp`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email, type: "sign-in" }),
    }),
  );
  expect(sent.status).toBe(200);
  const otp = /\b(\d{6})\b/.exec(vi.mocked(sendMail).mock.calls[0]?.[0].text ?? "")?.[1];
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/email-otp`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email, otp }),
    }),
  );
}

// Asks for a sign-in code and leaves it unused: a send counter and a pending code.
async function requestCode(email: string): Promise<void> {
  requestCount += 1;
  const res = await auth.handler(
    new Request(`${ORIGIN}/api/auth/email-otp/send-verification-otp`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": `10.1.0.${requestCount}`,
      },
      body: JSON.stringify({ email, type: "sign-in" }),
    }),
  );
  expect(res.status).toBe(200);
}

// A send counter's key is a hash of the address: the three keys of each address, sorted.
async function counterKeys(emails: readonly string[]): Promise<string[]> {
  const keys = await Promise.all(emails.map(async (e) => Object.values(await addressKeys(e))));
  return keys.flat().sort();
}

// The two tables that hold rows about an email without a foreign key to the user.
async function rowsNamingAnEmail() {
  const limits = await db.select({ key: rateLimit.key }).from(rateLimit);
  const codes = await db.select({ identifier: verification.identifier }).from(verification);
  return {
    rateLimit: limits
      .map((row) => row.key)
      .filter((key) => key.startsWith("addr-"))
      .sort(),
    verification: codes.map((row) => row.identifier).sort(),
  };
}

describe("/api/admin/users/[id]", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  describe("PATCH", () => {
    it("rejects callers who are not a fresh admin", async () => {
      await userWithCookie("victim", "victim@example.com");
      await expectGuardDenials((cookie) => patch(cookie, "victim", { isBanned: true }));
      expect((await userRow("victim"))?.banned).toBe(false);
    });

    it("answers 400 for a bad body", async () => {
      await userWithCookie("victim", "victim@example.com");
      const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      for (const body of [{}, { isBanned: "yes" }, { isBanned: true, extra: 1 }, "{nope"]) {
        const res = await patch(cookie, "victim", body);
        expect(res.status).toBe(400);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(errorResponseSchema.parse(await res.json())).toEqual({ error: "bad_request" });
      }
      expect((await userRow("victim"))?.banned).toBe(false);
    });

    it("answers 400 for a non-JSON content type and bans nobody", async () => {
      await userWithCookie("victim", "victim@example.com");
      const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      const req = plainTextRequest("PATCH", `${ORIGIN}/api/admin/users/victim`, cookie, {
        isBanned: true,
      });
      const res = await PATCH(req, { params: Promise.resolve({ id: "victim" }) });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "bad_request" });
      expect((await userRow("victim"))?.banned).toBe(false);
      expect(await sessionCount("victim")).toBe(1);
    });

    it("answers 404 for an unknown id", async () => {
      const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      const res = await patch(cookie, UNKNOWN_ID, { isBanned: true });
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "not_found" });
    });

    it("answers 409 for the admin's own id and changes nothing", async () => {
      const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      const res = await patch(cookie, ADMIN_ID, { isBanned: true });
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: "conflict" });
      expect((await userRow(ADMIN_ID))?.banned).toBe(false);
      expect(await sessionCount(ADMIN_ID)).toBe(1);
    });

    it("bans at once: columns set, sessions gone, old cookie refused, other users untouched", async () => {
      const adminCookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      const victimCookie = await userWithCookie("victim", "victim@example.com");
      await userWithCookie("bystander", "bystander@example.com");
      expect(
        await requireSession(adminRequest("GET", `${ORIGIN}/x`, victimCookie)),
      ).not.toBeInstanceOf(Response);

      const res = await patch(adminCookie, "victim", { isBanned: true });
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(patchUserResponseSchema.parse(await res.json())).toEqual({
        id: "victim",
        isBanned: true,
      });

      const row = await userRow("victim");
      expect(row).toMatchObject({ banned: true, banExpires: null });
      expect(await sessionCount("victim")).toBe(0);
      const old = await requireSession(adminRequest("GET", `${ORIGIN}/x`, victimCookie));
      expect(old).toBeInstanceOf(Response);
      expect((old as Response).status).toBe(401);

      expect((await userRow("bystander"))?.banned).toBe(false);
      expect(await sessionCount("bystander")).toBe(1);
      expect(await sessionCount(ADMIN_ID)).toBe(1);
    });

    it("keeps a banned saved user from signing in, and lets them back in after unban", async () => {
      const adminCookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      await userWithCookie("victim", "victim@example.com");

      await patch(adminCookie, "victim", { isBanned: true, reason: "spam" });
      expect((await userRow("victim"))?.banReason).toBe("spam");
      const refused = await signInWithCode("victim@example.com");
      expect(refused.status).toBe(403);
      expect(((await refused.json()) as { code: string }).code).toBe("BANNED_USER");
      expect(await sessionCount("victim")).toBe(0);

      const res = await patch(adminCookie, "victim", { isBanned: false });
      expect(patchUserResponseSchema.parse(await res.json())).toEqual({
        id: "victim",
        isBanned: false,
      });
      expect(await userRow("victim")).toMatchObject({
        banned: false,
        banReason: null,
        banExpires: null,
      });
      const allowed = await signInWithCode("victim@example.com");
      expect(allowed.status).toBe(200);
      expect(await sessionCount("victim")).toBe(1);
    });
  });

  describe("PATCH unban", () => {
    it("leaves the sessions of a user who is unbanned", async () => {
      const adminCookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      await userWithCookie("victim", "victim@example.com");
      await db.update(user).set({ banned: true }).where(eq(user.id, "victim"));
      expect(await sessionCount("victim")).toBe(1);

      const res = await patch(adminCookie, "victim", { isBanned: false });
      expect(res.status).toBe(200);
      expect((await userRow("victim"))?.banned).toBe(false);
      expect(await sessionCount("victim")).toBe(1);
    });
  });

  describe("DELETE", () => {
    it("rejects callers who are not a fresh admin", async () => {
      await userWithCookie("victim", "victim@example.com");
      await expectGuardDenials((cookie) => del(cookie, "victim"));
      expect(await userRow("victim")).toBeDefined();
    });

    it("answers 404 for an unknown id", async () => {
      const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      const res = await del(cookie, UNKNOWN_ID);
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "not_found" });
    });

    it("answers 409 for the admin's own id and deletes nothing", async () => {
      const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      const res = await del(cookie, ADMIN_ID);
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: "conflict" });
      expect(await userRow(ADMIN_ID)).toBeDefined();
    });

    it("deletes the user with events, reports and sessions, and leaves everyone else", async () => {
      const adminCookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      await userWithCookie("victim", "victim@example.com");
      await userWithCookie("bystander", "bystander@example.com");
      await seedActivity("victim");
      await seedActivity("bystander");

      const res = await del(adminCookie, "victim");
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.getSetCookie()).toEqual([]);
      expect(deleteAccountResponseSchema.parse(await res.json())).toEqual({ isDeleted: true });

      expect(await userRow("victim")).toBeUndefined();
      expect(await db.select().from(event).where(eq(event.userId, "victim"))).toHaveLength(0);
      expect(await db.select().from(report).where(eq(report.userId, "victim"))).toHaveLength(0);
      expect(await sessionCount("victim")).toBe(0);

      expect(await db.select().from(event).where(eq(event.userId, "bystander"))).toHaveLength(1);
      expect(await db.select().from(report).where(eq(report.userId, "bystander"))).toHaveLength(1);
      expect(await sessionCount("bystander")).toBe(1);
      expect(
        await requireSession(adminRequest("GET", `${ORIGIN}/x`, adminCookie)),
      ).not.toBeInstanceOf(Response);
    });

    it("removes the send counter and a pending code of the email, and no other address's", async () => {
      const adminCookie = await userWithCookie(ADMIN_ID, "admin@example.com");
      await userWithCookie("victim", "victim@example.com");
      await userWithCookie("bystander", "bystander@example.com");
      // The last two are nobody's account and contain the deleted address.
      const kept = ["bystander@example.com", "victim@example.com.ee", "xvictim@example.com"];
      for (const email of ["victim@example.com", ...kept]) await requestCode(email);
      expect(await rowsNamingAnEmail()).toEqual({
        rateLimit: await counterKeys(["victim@example.com", ...kept]),
        verification: ["victim@example.com", ...kept].map((email) => `sign-in-otp-${email}`).sort(),
      });

      const res = await del(adminCookie, "victim");
      expect(res.status).toBe(200);

      expect(await userRow("victim")).toBeUndefined();
      expect(await rowsNamingAnEmail()).toEqual({
        rateLimit: await counterKeys(kept),
        verification: [
          "sign-in-otp-bystander@example.com",
          "sign-in-otp-victim@example.com.ee",
          "sign-in-otp-xvictim@example.com",
        ],
      });
    });
  });
});
