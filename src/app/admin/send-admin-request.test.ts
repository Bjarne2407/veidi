import { afterEach, describe, expect, it, vi } from "vitest";

import { sendAdminRequest } from "./send-admin-request";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubFetch(res: Response) {
  const fetchMock = vi.fn().mockResolvedValue(res);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("sendAdminRequest", () => {
  it("sends a JSON body and returns the response", async () => {
    const res = Response.json({ ok: true });
    const fetchMock = stubFetch(res);
    const router = { push: vi.fn() };
    expect(
      await sendAdminRequest(router, "/api/admin/access", "PUT", { signupMode: "public" }),
    ).toBe(res);
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/access", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: '{"signupMode":"public"}',
    });
    expect(router.push).not.toHaveBeenCalled();
  });

  it("sends no body or content type without one", async () => {
    const fetchMock = stubFetch(Response.json({}));
    await sendAdminRequest({ push: vi.fn() }, "/api/admin/invites/x", "DELETE");
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/invites/x", { method: "DELETE" });
  });

  it("sends the browser to log in after a stale sign-in", async () => {
    stubFetch(
      Response.json(
        { error: "unauthorized" },
        { status: 401, headers: { "X-Admin-Reason": "stale_sign_in" } },
      ),
    );
    const router = { push: vi.fn() };
    expect(await sendAdminRequest(router, "/api/admin/access", "PUT", {})).toBeNull();
    expect(router.push).toHaveBeenCalledWith("/save?mode=login");
  });

  it("logs and returns null when the request never gets an answer", async () => {
    const failure = new TypeError("Failed to fetch");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(failure));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const router = { push: vi.fn() };
    expect(await sendAdminRequest(router, "/api/admin/access", "PUT", {})).toBeNull();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("no response"), failure);
    expect(router.push).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("returns a plain 401 without redirecting", async () => {
    const res = Response.json({ error: "unauthorized" }, { status: 401 });
    stubFetch(res);
    const router = { push: vi.fn() };
    expect(await sendAdminRequest(router, "/api/admin/access", "PUT", {})).toBe(res);
    expect(router.push).not.toHaveBeenCalled();
  });
});
