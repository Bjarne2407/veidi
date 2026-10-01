import { beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_REPORT_NOTE_LENGTH } from "@/contracts/api";
import { userWithCookie } from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { report } from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { POST } from "./route";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

// Written out, not imported: a change of the cap should be a change here too.
const CAP_BYTES = 16 * 1024;

const VALID = {
  itemId: "w-tere",
  category: "estonian",
  note: "Should be tere",
  context: { mode: "produce", answer: "tere", path: "/lesson", appVersion: "1.0.0" },
};

function send(cookie: string, body: string, headers: Record<string, string> = {}) {
  const all = new Headers({ "content-type": "application/json", cookie, ...headers });
  // An empty content type means: send none. Bytes, because a string body would get text/plain.
  if (all.get("content-type") === "") all.delete("content-type");
  return POST(
    new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: all,
      body: new TextEncoder().encode(body),
    }),
  );
}

async function expectRefused(res: Response) {
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "bad_request" });
  expect(await db.select().from(report)).toHaveLength(0);
  expect(sendMail).not.toHaveBeenCalled();
}

describe("POST /api/reports body", () => {
  let cookie = "";
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    // Without an operator address no report is mailed, and "mails nothing" would prove nothing.
    env.OPERATOR_EMAIL = "ops@example.com";
    vi.mocked(sendMail).mockReset().mockResolvedValue(undefined);
    cookie = await userWithCookie("u1", "u1@example.com");
  });

  describe("size", () => {
    // Valid JSON of 20 KiB: JSON.parse ignores trailing spaces.
    const big = JSON.stringify(VALID).padEnd(20 * 1024, " ");

    it.each([
      ["no Content-Length", {}],
      ["a true Content-Length", { "content-length": String(big.length) }],
      ["a Content-Length that lies", { "content-length": "10" }],
    ])("answers 400 for a 20 KiB report sent with %s, stores and mails nothing", async (_n, h) => {
      await expectRefused(await send(cookie, big, h));
    });

    it("accepts the largest report the contract allows", async () => {
      // A control character is six bytes in JSON (\u0001), the most a character can take.
      const body = JSON.stringify({
        ...VALID,
        note: "\u0001".repeat(MAX_REPORT_NOTE_LENGTH),
        context: {
          itemId: "w-tere",
          mode: "produce",
          answer: "\u0001".repeat(500),
          path: "\u0001".repeat(500),
          appVersion: "\u0001".repeat(64),
        },
      });
      expect(body.length).toBeGreaterThan(12 * 1024);
      expect(body.length).toBeLessThan(CAP_BYTES);
      const res = await send(cookie, body);
      expect(res.status).toBe(200);
      expect(await db.select().from(report)).toHaveLength(1);
    });
  });

  describe("content type", () => {
    // What a cross-site form can send without a preflight, and a request that names no type.
    it.each(["text/plain", "text/plain;charset=UTF-8", "application/x-www-form-urlencoded", ""])(
      "answers 400 for a valid report sent as '%s', stores and mails nothing",
      async (type) => {
        await expectRefused(await send(cookie, JSON.stringify(VALID), { "content-type": type }));
      },
    );

    it.each(["application/json", "application/json; charset=utf-8"])(
      "stores a report sent as '%s'",
      async (type) => {
        const res = await send(cookie, JSON.stringify(VALID), { "content-type": type });
        expect(res.status).toBe(200);
        expect(await db.select().from(report)).toHaveLength(1);
        expect(sendMail).toHaveBeenCalledTimes(1);
      },
    );
  });

  // Postgres refuses U+0000 in text and jsonb: without a check the insert throws (a 500).
  describe("a NUL character", () => {
    const NUL = "\u0000";

    it.each([
      ["the note", { ...VALID, note: `te${NUL}re` }],
      ["the context answer", { ...VALID, context: { ...VALID.context, answer: NUL } }],
      ["the context path", { ...VALID, context: { ...VALID.context, path: `/lesson${NUL}` } }],
      ["the app version", { ...VALID, context: { ...VALID.context, appVersion: `1${NUL}` } }],
    ])("in %s gets 400, stores and mails nothing", async (_name, body) => {
      await expectRefused(await send(cookie, JSON.stringify(body)));
    });

    it("as a raw byte in the note gets 400, stores and mails nothing", async () => {
      const body = JSON.stringify(VALID).replace("Should be tere", `Should be${NUL}tere`);
      await expectRefused(await send(cookie, body));
    });

    it("stores a note of the six characters backslash, u, 0, 0, 0, 0", async () => {
      const note = String.raw`\u0000`;
      const res = await send(cookie, JSON.stringify({ ...VALID, note }));
      expect(res.status).toBe(200);
      const [row] = await db.select().from(report);
      expect(row?.note).toBe(note);
    });
  });
});
