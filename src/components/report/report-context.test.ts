import { describe, expect, it } from "vitest";

import { reportContextSchema } from "@/contracts/api";

import { buildReportContext } from "./report-context";

describe("buildReportContext", () => {
  it("keeps a full context", () => {
    const context = buildReportContext({
      itemId: "w-tere",
      mode: "produce",
      answer: "tere",
      path: "/lesson/u01-l1",
      appVersion: "abc123",
    });
    expect(context).toEqual({
      itemId: "w-tere",
      mode: "produce",
      answer: "tere",
      path: "/lesson/u01-l1",
      appVersion: "abc123",
    });
    expect(reportContextSchema.parse(context)).toEqual(context);
  });

  it("builds a minimal context without undefined keys", () => {
    const context = buildReportContext({
      itemId: undefined,
      mode: undefined,
      answer: undefined,
      path: "/",
      appVersion: "v1",
    });
    expect(Object.keys(context).sort()).toEqual(["appVersion", "path"]);
    expect(reportContextSchema.parse(context)).toEqual(context);
  });

  it("strips the query and hash from the path", () => {
    expect(buildReportContext({ path: "/join?code=secret#x" }).path).toBe("/join");
    expect(buildReportContext({ path: "/a#frag?b" }).path).toBe("/a");
  });

  it("clips a long answer, path and version to the contract maxima", () => {
    const context = buildReportContext({
      answer: "a".repeat(600),
      path: `/${"p".repeat(600)}`,
      appVersion: "v".repeat(100),
    });
    expect(context.answer).toHaveLength(500);
    expect(context.path).toHaveLength(500);
    expect(context.appVersion).toHaveLength(64);
    expect(reportContextSchema.parse(context)).toEqual(context);
  });

  it("defaults appVersion to the build commit, dev when unset", () => {
    expect(buildReportContext({ path: "/" }).appVersion).toBe("dev");
  });
});
