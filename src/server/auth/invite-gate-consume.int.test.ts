import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { INVITE_COOKIE } from "@/server/access";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { invite, session, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { SIGNUP_CLOSED } from "./invite-gate";
import { setSignupMode } from "./test-helpers";

const ORIGIN = "http://localhost:3000";

function signInAsGuest(code: string) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/anonymous`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": "10.2.0.1",
        cookie: `${INVITE_COOKIE}=${code}`,
      },
      body: "{}",
    }),
  );
}

async function usesOf(code: string): Promise<number | undefined> {
  const [row] = await db.select({ uses: invite.uses }).from(invite).where(eq(invite.code, code));
  return row?.uses;
}

async function expectClosed(res: Response) {
  expect(res.status).toBe(403);
  expect(((await res.json()) as { code: string }).code).toBe(SIGNUP_CLOSED);
}

// Runs `before` when the query is awaited, then the real query. Lets a test
// interleave a statement between a hook's check and its write, deterministically.
function delayed<T extends object>(builder: T, before: () => Promise<unknown>): T {
  let ran: Promise<unknown> | undefined;
  const start = () => (ran ??= before());
  return new Proxy(builder, {
    get(target, prop) {
      const value: unknown = Reflect.get(target, prop);
      if (typeof value !== "function") return value;
      if (prop === "then") {
        return (resolve: unknown, reject: unknown) =>
          start().then(
            () => Reflect.apply(value, target, [resolve, reject]) as unknown,
            reject as (e: unknown) => unknown,
          );
      }
      return (...args: unknown[]) => {
        const next: unknown = Reflect.apply(value, target, args);
        return typeof next === "object" && next !== null ? delayed(next, start) : next;
      };
    },
  });
}

// Wraps `method` so queries on `table` run `before` first.
function interpose(
  method: "insert" | "update" | "delete",
  table: unknown,
  before: () => Promise<unknown>,
) {
  const real = db[method].bind(db) as (t: unknown) => object;
  vi.spyOn(db, method).mockImplementation(((t: unknown) => {
    const builder = real(t);
    return t === table ? delayed(builder, before) : builder;
  }) as never);
}

describe("invite gate, failures in the after hook", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("invite");
    await db.insert(invite).values({ code: "abc", label: "test", maxUses: 1 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function expectNoAccount(res: Response) {
    await expectClosed(res);
    expect(await db.select().from(user)).toHaveLength(0);
    expect(await db.select().from(session)).toHaveLength(0);
    const cookies = res.headers.getSetCookie();
    expect(cookies.some((c) => c.startsWith("__Secure-better-auth.session_token"))).toBe(false);
  }

  // The before hook passes, then another sign-up takes the last use.
  function loseTheRace() {
    const realUpdate = db.update.bind(db);
    interpose("insert", user, () =>
      realUpdate(invite).set({ uses: 1 }).where(eq(invite.code, "abc")),
    );
  }

  it("removes the user when the invite is used up between check and consume", async () => {
    loseTheRace();
    await expectNoAccount(await signInAsGuest("abc"));
    expect(await usesOf("abc")).toBe(1);
  });

  it("removes the user when the consume throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    interpose("update", invite, () => Promise.reject(new Error("connection lost")));
    await expectNoAccount(await signInAsGuest("abc"));
    expect(await usesOf("abc")).toBe(0);
  });

  it("still answers closed and logs the user id when the removal fails too", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    loseTheRace();
    interpose("delete", user, () => Promise.reject(new Error("connection lost")));

    await expectClosed(await signInAsGuest("abc"));
    const [left] = await db.select().from(user);
    expect(left).toBeDefined();
    expect(logged.mock.calls.some((c) => String(c[0]).includes(left?.id ?? "?"))).toBe(true);
  });
});
