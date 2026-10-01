import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { userWithCookie } from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { userSettings } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { PUT } from "./route";

const VALID = JSON.stringify({ minutes: 5, retention: 0.8 });

function send(cookie: string, body: string, headers: Record<string, string> = {}) {
  const all = new Headers({ "content-type": "application/json", cookie, ...headers });
  // An empty content type means: send none. Bytes, because a string body would get text/plain.
  if (all.get("content-type") === "") all.delete("content-type");
  return PUT(
    new Request("http://localhost:3000/api/settings", {
      method: "PUT",
      headers: all,
      body: new TextEncoder().encode(body),
    }),
  );
}

async function expectRefused(res: Response) {
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "bad_request" });
  expect(await db.select().from(userSettings).where(eq(userSettings.userId, "u1"))).toHaveLength(0);
}

describe("PUT /api/settings body", () => {
  let cookie = "";
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    cookie = await userWithCookie("u1", "u1@example.com");
  });

  describe("size", () => {
    // Valid JSON of 20 KiB: JSON.parse ignores trailing spaces.
    const big = VALID.padEnd(20 * 1024, " ");

    it.each([
      ["no Content-Length", {}],
      ["a true Content-Length", { "content-length": String(big.length) }],
      ["a Content-Length that lies", { "content-length": "10" }],
    ])(
      "answers 400 for 20 KiB of valid settings sent with %s and stores nothing",
      async (_n, h) => {
        await expectRefused(await send(cookie, big, h));
      },
    );
  });

  describe("content type", () => {
    // What a cross-site form can send without a preflight, and a request that names no type.
    it.each(["text/plain", "text/plain;charset=UTF-8", "application/x-www-form-urlencoded", ""])(
      "answers 400 for valid settings sent as '%s' and stores nothing",
      async (type) => {
        await expectRefused(await send(cookie, VALID, { "content-type": type }));
      },
    );

    it("keeps the stored settings when a text/plain PUT is refused", async () => {
      expect((await send(cookie, VALID)).status).toBe(200);
      const other = JSON.stringify({ minutes: 15, retention: 0.95 });
      expect((await send(cookie, other, { "content-type": "text/plain" })).status).toBe(400);
      const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, "u1"));
      expect(row?.minutes).toBe(5);
      expect(row?.retention).toBeCloseTo(0.8, 5);
    });

    it.each(["application/json", "application/json; charset=utf-8"])(
      "stores settings sent as '%s'",
      async (type) => {
        const res = await send(cookie, VALID, { "content-type": type });
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ minutes: 5, retention: 0.8 });
      },
    );
  });
});
