import { describe, expect, it } from "vitest";

import { nextSort, personName, sortUsers, START_SORT } from "./people-sort";
import { ANNA, BO, GUEST, IDLE } from "./test-users";

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
const ALL = [IDLE, GUEST, BO, ANNA];

describe("sortUsers", () => {
  it("starts with the newest activity first and people without an event last", () => {
    expect(START_SORT).toEqual({ key: "lastActive", dir: "desc" });
    expect(ids(sortUsers(ALL, START_SORT))).toEqual(["u-anna", "u-bo", "u-guest", "u-idle"]);
  });

  it("puts people without an event last when the direction turns", () => {
    expect(ids(sortUsers(ALL, { key: "lastActive", dir: "asc" }))).toEqual([
      "u-guest",
      "u-bo",
      "u-anna",
      "u-idle",
    ]);
  });

  it("sorts numbers largest first and turns around", () => {
    expect(ids(sortUsers(ALL, { key: "streak", dir: "desc" }))).toEqual([
      "u-bo",
      "u-anna",
      "u-guest",
      "u-idle",
    ]);
    expect(ids(sortUsers(ALL, { key: "answers", dir: "asc" }))).toEqual([
      "u-idle",
      "u-guest",
      "u-bo",
      "u-anna",
    ]);
  });

  it("keeps people without a unit or an invite last in both directions", () => {
    expect(ids(sortUsers(ALL, { key: "unit", dir: "desc" })).slice(0, 2)).toEqual([
      "u-bo",
      "u-anna",
    ]);
    expect(ids(sortUsers(ALL, { key: "unit", dir: "asc" })).slice(0, 2)).toEqual([
      "u-anna",
      "u-bo",
    ]);
    expect(ids(sortUsers(ALL, { key: "invite", dir: "asc" })).slice(0, 2)).toEqual([
      "u-anna",
      "u-guest",
    ]);
    expect(ids(sortUsers(ALL, { key: "invite", dir: "desc" })).slice(0, 2)).toEqual([
      "u-guest",
      "u-anna",
    ]);
  });

  it("sorts the person by name, ignoring case, with Guest among the names", () => {
    expect(ids(sortUsers(ALL, { key: "person", dir: "asc" }))).toEqual([
      "u-anna",
      "u-bo",
      "u-guest",
      "u-idle",
    ]);
  });

  it("sorts by the day joined", () => {
    expect(ids(sortUsers(ALL, { key: "joined", dir: "desc" }))).toEqual([
      "u-guest",
      "u-idle",
      "u-anna",
      "u-bo",
    ]);
  });

  it("breaks a tie by newest joined, then by id", () => {
    const a = { ...ANNA, id: "a", streak: 1, joinedAt: "2026-01-01T00:00:00.000Z" };
    const b = { ...ANNA, id: "b", streak: 1, joinedAt: "2026-02-01T00:00:00.000Z" };
    const c = { ...ANNA, id: "c", streak: 1, joinedAt: "2026-02-01T00:00:00.000Z" };
    expect(ids(sortUsers([a, c, b], { key: "streak", dir: "desc" }))).toEqual(["b", "c", "a"]);
    expect(ids(sortUsers([a, c, b], { key: "streak", dir: "asc" }))).toEqual(["b", "c", "a"]);
  });

  it("does not change the list it is given", () => {
    const input = [IDLE, ANNA];
    sortUsers(input, START_SORT);
    expect(ids(input)).toEqual(["u-idle", "u-anna"]);
  });
});

describe("nextSort", () => {
  it("turns the direction on a second click of the same column", () => {
    expect(nextSort({ key: "lastActive", dir: "desc" }, "lastActive")).toEqual({
      key: "lastActive",
      dir: "asc",
    });
    expect(nextSort({ key: "lastActive", dir: "asc" }, "lastActive").dir).toBe("desc");
  });

  it("starts numbers and dates descending and text ascending", () => {
    expect(nextSort(START_SORT, "streak")).toEqual({ key: "streak", dir: "desc" });
    expect(nextSort(START_SORT, "joined")).toEqual({ key: "joined", dir: "desc" });
    expect(nextSort(START_SORT, "person")).toEqual({ key: "person", dir: "asc" });
    expect(nextSort(START_SORT, "invite")).toEqual({ key: "invite", dir: "asc" });
  });
});

describe("personName", () => {
  it("is the email, or Guest", () => {
    expect(personName(ANNA)).toBe("anna@example.com");
    expect(personName(GUEST)).toBe("Guest");
  });
});
