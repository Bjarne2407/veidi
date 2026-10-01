import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { user, verification } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { ALLOWED_AUTH_PATHS } from "./allowed-paths";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const EMAIL = "learner@example.com";

// Each request gets its own IP so Better Auth's per-IP limits stay out of the way.
let requestCount = 0;

function call(
  method: string,
  path: string,
  opts: { body?: unknown; cookie?: string | undefined } = {},
) {
  requestCount += 1;
  const headers = new Headers({
    origin: ORIGIN,
    "cf-connecting-ip": `10.${Math.floor(requestCount / 250)}.0.${requestCount % 250}`,
  });
  if (opts.cookie) headers.set("cookie", opts.cookie);
  const hasBody = method !== "GET";
  if (hasBody) headers.set("content-type", "application/json");
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method,
      headers,
      body: hasBody ? JSON.stringify(opts.body ?? {}) : null,
    }),
  );
}

function sessionCookie(res: Response): string {
  const found = res.headers
    .getSetCookie()
    .find((c) => c.startsWith("__Secure-better-auth.session_token="));
  expect(found).toBeDefined();
  return found?.split(";")[0] ?? "";
}

async function requestCode(cookie?: string): Promise<string> {
  vi.mocked(sendMail).mockClear();
  const body = { email: EMAIL, type: "sign-in" };
  const res = await call("POST", "/email-otp/send-verification-otp", { body, cookie });
  expect(res.status).toBe(200);
  return /\b\d{6}\b/.exec(vi.mocked(sendMail).mock.calls[0]?.[0].text ?? "")?.[0] ?? "";
}

async function signInWithCode(): Promise<string> {
  const otp = await requestCode();
  const res = await call("POST", "/sign-in/email-otp", { body: { email: EMAIL, otp } });
  expect(res.status).toBe(200);
  return sessionCookie(res);
}

async function signInAsGuest(): Promise<string> {
  const res = await call("POST", "/sign-in/anonymous");
  expect(res.status).toBe(200);
  return sessionCookie(res);
}

// Endpoints the app never calls (audit F1 and F9), with a body that would get
// past each endpoint's own validation.
const UNUSED: readonly (readonly [method: string, path: string, body?: unknown])[] = [
  ["GET", "/list-sessions"],
  ["POST", "/revoke-session", { token: "x" }],
  ["POST", "/revoke-sessions"],
  ["POST", "/revoke-other-sessions"],
  ["POST", "/update-session", {}],
  ["POST", "/update-user", { name: "x" }],
  ["POST", "/delete-anonymous-user"],
  ["GET", "/list-accounts"],
  ["POST", "/unlink-account", { providerId: "credential" }],
  ["POST", "/sign-up/email", { email: "b@example.com", password: "password123", name: "B" }],
  ["POST", "/sign-in/email", { email: EMAIL, password: "password123" }],
  ["POST", "/sign-in/social", { provider: "github" }],
  ["POST", "/change-email", { newEmail: "b@example.com" }],
  ["POST", "/delete-user", {}],
  ["POST", "/email-otp/check-verification-otp", { email: EMAIL, type: "sign-in", otp: "000000" }],
  ["POST", "/email-otp/request-password-reset", { email: EMAIL }],
  ["POST", "/forget-password/email-otp", { email: EMAIL }],
  ["POST", "/email-otp/reset-password", { email: EMAIL, otp: "000000", password: "password123" }],
  ["POST", "/email-otp/request-email-change", { newEmail: "b@example.com" }],
  ["POST", "/email-otp/change-email", { newEmail: "b@example.com", otp: "000000" }],
  ["POST", "/email-otp/verify-email", { email: EMAIL, otp: "000000" }],
  ["GET", "/admin/list-users"],
  ["POST", "/admin/set-role", { userId: "x", role: "admin" }],
  ["GET", "/ok"],
  ["GET", "/error"],
];

interface Registered {
  name: string;
  path: string | undefined;
  methods: string[];
  run: (input: object) => Promise<unknown>;
}

function methodsOf(declared: unknown): string[] {
  const list = Array.isArray(declared) ? declared : [declared];
  return list.map((m) => (typeof m === "string" && m !== "*" ? m : "POST"));
}

describe("Better Auth endpoint allowlist", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockClear();
  });

  it("answers 404 on every unused endpoint for a signed-in user and sends no mail", async () => {
    const cookie = await signInWithCode();
    vi.mocked(sendMail).mockClear();

    for (const [method, path, body] of UNUSED) {
      const res = await call(method, path, { body, cookie });
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    expect(sendMail).not.toHaveBeenCalled();
    // Nothing above signed the user out or deleted the account.
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(session?.user.email).toBe(EMAIL);
  });

  it("answers 404 on every registered endpoint that is not on the allowlist", async () => {
    const cookie = await signInWithCode();
    // Typed as always having a path; server-only endpoints have none at runtime.
    const registered: Registered[] = Object.entries(auth.api).map(([name, endpoint]) => ({
      name,
      path: endpoint.path,
      methods: methodsOf(endpoint.options.method),
      run: endpoint as unknown as (input: object) => Promise<unknown>,
    }));
    const paths = registered.map((endpoint) => endpoint.path);
    // The list is real: it holds the endpoints we know and every allowed one.
    expect(paths).toEqual(expect.arrayContaining(["/update-user", "/admin/list-users"]));
    expect(paths).toEqual(expect.arrayContaining([...ALLOWED_AUTH_PATHS]));

    const open: string[] = [];
    for (const { name, path, methods, run } of registered) {
      if (path === undefined) {
        // Not mounted on the router; the hook closes it for auth.api callers too.
        await expect(run({ body: {} }), name).rejects.toMatchObject({ status: "NOT_FOUND" });
        continue;
      }
      if (ALLOWED_AUTH_PATHS.has(path)) continue;
      for (const method of methods) {
        const res = await call(method, path, { cookie });
        if (res.status !== 404) open.push(`${method} ${path} -> ${res.status}`);
      }
    }
    expect(open).toEqual([]);
  });

  it("does not let a signed-in user set a name through update-user", async () => {
    const cookie = await signInWithCode();
    const res = await call("POST", "/update-user", {
      body: { name: "x".repeat(1000), image: "y".repeat(1000) },
      cookie,
    });
    expect(res.status).toBe(404);
    const [row] = await db.select().from(user).where(eq(user.email, EMAIL));
    expect(row?.name).toBe("");
    expect(row?.image).toBeNull();
  });

  it("does not let a guest set a name through update-user", async () => {
    const cookie = await signInAsGuest();
    const [before] = await db.select().from(user);
    const res = await call("POST", "/update-user", { body: { name: "x".repeat(1000) }, cookie });
    expect(res.status).toBe(404);
    const [after] = await db.select().from(user);
    expect(after?.name).toBe(before?.name);
    expect(after?.image).toBeNull();
  });

  it("refuses a sign-in body with a name or an image and leaves the code usable", async () => {
    const otp = await requestCode();
    const [codeRow] = await db.select().from(verification);

    for (const extra of [{ name: "x".repeat(1000) }, { image: "y".repeat(1000) }, { role: "a" }]) {
      const res = await call("POST", "/sign-in/email-otp", {
        body: { email: EMAIL, otp, ...extra },
      });
      expect(res.status, JSON.stringify(Object.keys(extra))).toBe(400);
    }
    expect(await db.select().from(user)).toHaveLength(0);
    expect(await db.select().from(verification)).toEqual([codeRow]);

    // The body the app sends still signs in.
    const res = await call("POST", "/sign-in/email-otp", { body: { email: EMAIL, otp } });
    expect(res.status).toBe(200);
    const [row] = await db.select().from(user);
    expect(row).toMatchObject({ email: EMAIL, name: "", image: null });
  });

  it("keeps the calls the app makes working: guest, session, link, sign-out", async () => {
    const guest = await signInAsGuest();
    const asGuest = await call("GET", "/get-session", { cookie: guest });
    expect(asGuest.status).toBe(200);
    expect(await asGuest.json()).toMatchObject({ user: { isAnonymous: true } });

    // The guest saves progress: the code sign-in carries the guest cookie.
    const otp = await requestCode(guest);
    const linked = await call("POST", "/sign-in/email-otp", {
      body: { email: EMAIL, otp },
      cookie: guest,
    });
    expect(linked.status).toBe(200);
    const cookie = sessionCookie(linked);
    const asUser = await call("GET", "/get-session", { cookie });
    expect(await asUser.json()).toMatchObject({ user: { email: EMAIL, isAnonymous: false } });

    const out = await call("POST", "/sign-out", { cookie });
    expect(out.status).toBe(200);
    const after = await call("GET", "/get-session", { cookie });
    expect(after.status).toBe(200);
    expect(await after.json()).toBeNull();
  });
});
