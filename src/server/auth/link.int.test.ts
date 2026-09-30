import { eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { event, user, userSettings } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const EMAIL = "learner@example.com";
const GUEST_EVENTS = 5;

// Each request gets its own IP so Better Auth's per-IP limits stay out of the way.
let requestCount = 0;

function post(path: string, body: unknown, cookie?: string) {
  requestCount += 1;
  const headers = new Headers({
    origin: ORIGIN,
    "content-type": "application/json",
    "cf-connecting-ip": `10.0.1.${requestCount}`,
  });
  if (cookie) headers.set("cookie", cookie);
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

function sessionCookie(res: Response): string | undefined {
  return res.headers
    .getSetCookie()
    .find((c) => c.startsWith("__Secure-better-auth.session_token="))
    ?.split(";")[0];
}

async function signInGuest(): Promise<{ id: string; cookie: string }> {
  const res = await post("sign-in/anonymous", {});
  expect(res.status).toBe(200);
  const cookie = sessionCookie(res) ?? "";
  const body = (await res.json()) as { user: { id: string } };
  return { id: body.user.id, cookie };
}

// Requests a code for EMAIL and signs in with it, as the guest when a cookie is given.
async function signInWithEmail(cookie?: string): Promise<Response> {
  vi.mocked(sendMail).mockClear();
  const sent = await post("email-otp/send-verification-otp", { email: EMAIL, type: "sign-in" });
  expect(sent.status).toBe(200);
  const text = vi.mocked(sendMail).mock.calls[0]?.[0].text ?? "";
  const otp = /\b(\d{6})\b/.exec(text)?.[1] ?? "";
  return post("sign-in/email-otp", { email: EMAIL, otp }, cookie);
}

async function accountId(): Promise<string> {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, EMAIL));
  expect(row).toBeDefined();
  return row?.id ?? "";
}

async function addEvents(userId: string, count: number): Promise<string[]> {
  const rows = Array.from({ length: count }, (_, i) => ({
    id: crypto.randomUUID(),
    userId,
    at: new Date(Date.UTC(2026, 8, 1, 12, i)),
    offsetMin: 180,
    kind: "time" as const,
    ref: "session",
    data: { ms: 60_000 + i },
  }));
  await db.insert(event).values(rows);
  return rows.map((r) => r.id);
}

async function eventsOf(userId: string) {
  return db.select().from(event).where(eq(event.userId, userId));
}

describe("linking a guest to an account", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.restoreAllMocks();
  });

  it("keeps every guest event after sign-in deletes the guest user", async () => {
    const guest = await signInGuest();
    const ids = await addEvents(guest.id, GUEST_EVENTS);
    const before = await db.select().from(event).where(inArray(event.id, ids));
    expect(before).toHaveLength(GUEST_EVENTS);

    const res = await signInWithEmail(guest.cookie);
    expect(res.status).toBe(200);
    const accountUserId = await accountId();
    expect(accountUserId).not.toBe(guest.id);

    // Better Auth really deleted the guest, so the cascade had its chance.
    expect(await db.select().from(user).where(eq(user.id, guest.id))).toHaveLength(0);

    const after = await db.select().from(event).where(inArray(event.id, ids));
    expect(after).toHaveLength(GUEST_EVENTS);
    expect(after.every((e) => e.userId === accountUserId)).toBe(true);
    const strip = ({ userId: _userId, ...rest }: (typeof before)[number]) => rest;
    expect(after.map(strip).sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      before.map(strip).sort((a, b) => a.id.localeCompare(b.id)),
    );
    expect(await eventsOf(accountUserId)).toHaveLength(GUEST_EVENTS);
  });

  it("moves the guest's settings when the account has none", async () => {
    const guest = await signInGuest();
    await db.insert(userSettings).values({ userId: guest.id, retention: 0.85, minutes: 10 });

    expect((await signInWithEmail(guest.cookie)).status).toBe(200);
    const accountUserId = await accountId();

    const rows = await db.select().from(userSettings);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: accountUserId, retention: 0.85, minutes: 10 });
  });

  it("keeps the account's settings and drops the guest's when both exist", async () => {
    expect((await signInWithEmail()).status).toBe(200);
    const accountUserId = await accountId();
    await db.insert(userSettings).values({ userId: accountUserId, retention: 0.9, minutes: 15 });

    const guest = await signInGuest();
    await db.insert(userSettings).values({ userId: guest.id, retention: 0.8, minutes: 5 });

    expect((await signInWithEmail(guest.cookie)).status).toBe(200);

    const rows = await db.select().from(userSettings);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: accountUserId, retention: 0.9, minutes: 15 });
  });

  it("fails the sign-in and keeps the guest with its events when the move fails", async () => {
    const guest = await signInGuest();
    const ids = await addEvents(guest.id, GUEST_EVENTS);
    vi.spyOn(db, "transaction").mockRejectedValueOnce(new Error("connection lost"));

    const res = await signInWithEmail(guest.cookie);
    expect(res.status).toBe(500);
    expect(sessionCookie(res)).toBeUndefined();

    expect(await db.select().from(user).where(eq(user.id, guest.id))).toHaveLength(1);
    expect(await eventsOf(guest.id)).toHaveLength(GUEST_EVENTS);
    expect(await db.select().from(event).where(inArray(event.id, ids))).toHaveLength(GUEST_EVENTS);
  });
});
