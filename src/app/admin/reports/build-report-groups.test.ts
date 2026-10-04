import { describe, expect, it } from "vitest";

import { buildReportGroups } from "./build-report-groups";
import { groupsOf, ITEMS, report } from "./test-reports";

describe("buildReportGroups", () => {
  it("titles an item's group by its Estonian phrase", () => {
    const [g] = groupsOf([report()]);
    expect(g).toMatchObject({
      title: "Kas sa räägid eesti keelt?",
      isEstonian: true,
      en: "Do you speak Estonian?",
      where: "Unit 3 · Yes or no: kas",
      audio: "/audio/kas.mp3",
    });
  });

  it("titles a group by its item id when the item left the content", () => {
    const [g] = groupsOf([report({ itemId: "c99-9-99" })]);
    expect(g).toMatchObject({
      title: "c99-9-99",
      isEstonian: false,
      en: null,
      where: null,
      audio: null,
    });
  });

  it("titles a report without an item by the first line of its note", () => {
    const [g] = groupsOf([
      report({ itemId: null, category: "bug", note: "  Button stays grey\nReloading fixes it" }),
    ]);
    expect(g).toMatchObject({ title: "Button stays grey", isEstonian: false, itemId: null });
  });

  it("titles a report without an item and without a note by its category", () => {
    const [g] = groupsOf([report({ itemId: null, category: "bug", note: "" })]);
    expect(g?.title).toBe("App bug");
  });

  it("lists each category of the group once, newest report first, and labels the newest", () => {
    const [g] = groupsOf([
      report({ category: "estonian", createdAt: "2026-10-01T10:00:00.000Z" }),
      report({ category: "audio", createdAt: "2026-10-02T10:00:00.000Z" }),
      report({ category: "estonian", createdAt: "2026-10-03T10:00:00.000Z" }),
    ]);
    expect(g?.kinds).toEqual(["Estonian is wrong", "Audio sounds wrong"]);
    expect(g?.category).toBe("Estonian is wrong");
    expect(g?.count).toBe(3);
  });

  it("names the reporter by email, by invite label or as a guest", () => {
    const [g] = groupsOf([
      report({ createdAt: "2026-10-03T03:00:00.000Z" }),
      report({
        createdAt: "2026-10-03T02:00:00.000Z",
        reporter: { email: null, inviteLabel: "Uni course" },
      }),
      report({
        createdAt: "2026-10-03T01:00:00.000Z",
        reporter: { email: null, inviteLabel: null },
      }),
    ]);
    expect(g?.reports.map((r) => r.who)).toEqual([
      "sofia@example.org",
      "Guest · Uni course",
      "Guest",
    ]);
  });

  it("maps the exercise to its name and leaves out an empty typed answer", () => {
    const [g] = groupsOf([
      report({
        createdAt: "2026-10-03T02:00:00.000Z",
        context: { mode: "dictate", answer: "kas sa", path: "/p", appVersion: "1" },
      }),
      report({
        createdAt: "2026-10-03T01:00:00.000Z",
        context: { mode: "cloze", answer: "", path: "/p", appVersion: "1" },
      }),
    ]);
    expect(g?.reports.map((r) => [r.exercise, r.typed])).toEqual([
      ["Dictation", "kas sa"],
      ["Gap", null],
    ]);
  });

  it("keeps answer stats only from one attempt on", () => {
    const stats = new Map([
      ["u03-1-04", { attempts: 3, wrong: 1 }],
      ["u06-3-02", { attempts: 0, wrong: 0 }],
    ]);
    const groups = buildReportGroups(
      [report(), report({ itemId: "u06-3-02", createdAt: "2026-10-02T00:00:00.000Z" })],
      ITEMS,
      stats,
    );
    expect(groups.map((g) => g.answers)).toEqual([{ attempts: 3, wrong: 1 }, null]);
  });

  it("takes the latest resolve time of a resolved group and none for an open one", () => {
    const groups = buildReportGroups(
      [
        report({ resolvedAt: "2026-10-02T10:00:00.000Z", createdAt: "2026-10-01T10:00:00.000Z" }),
        report({ resolvedAt: "2026-10-02T12:00:00.000Z", createdAt: "2026-10-01T09:00:00.000Z" }),
        report({ itemId: "u06-3-02" }),
      ],
      ITEMS,
      new Map(),
    );
    expect(groups.map((g) => [g.resolved, g.resolvedAt])).toEqual([
      [false, null],
      [true, "2026-10-02T12:00:00.000Z"],
    ]);
  });
});
