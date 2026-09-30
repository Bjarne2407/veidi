import { afterEach, describe, expect, it, vi } from "vitest";

import type { PostReportRequest } from "@/contracts/api";

import { postReport } from "./post-report";

const body: PostReportRequest = {
  itemId: null,
  category: "bug",
  note: "",
  context: { path: "/", appVersion: "dev" },
};
const ID = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";

afterEach(() => vi.unstubAllGlobals());

describe("postReport", () => {
  it("posts the body as JSON to /api/reports and returns the parsed id", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: ID }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await postReport(body)).toEqual({ id: ID });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/reports");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(JSON.parse(init.body as string)).toEqual(body);
  });

  it("throws on a non-2xx answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "x" }, { status: 429 })),
    );
    await expect(postReport(body)).rejects.toThrow("HTTP 429");
  });

  it("throws on a body that is not { id }", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ id: "nope" })));
    await expect(postReport(body)).rejects.toThrow();
  });
});
