// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LatestSessionsPanel, type SessionRow } from "./latest-sessions-panel";

afterEach(cleanup);

const NOW = Date.parse("2026-10-03T12:00:00Z");

const session = (over: Partial<SessionRow> = {}): SessionRow => ({
  userId: "u1",
  email: "ada@example.com",
  endedAt: "2026-10-03T11:48:00Z",
  ms: 5 * 60_000,
  answers: 12,
  startedLesson: false,
  unit: 2,
  ...over,
});

describe("LatestSessionsPanel", () => {
  it("shows the person, how long ago, minutes, answers and unit", () => {
    render(<LatestSessionsPanel sessions={[session()]} now={NOW} />);
    expect(screen.getByText("ada@example.com")).toBeTruthy();
    expect(screen.getByText("12 min ago")).toBeTruthy();
    expect(screen.getByText("5 min, 12 answers · unit 2")).toBeTruthy();
    expect(screen.getByRole("link", { name: "People" }).getAttribute("href")).toBe("/admin/users");
  });

  it("rounds a 20 second session up to 1 min and 90 seconds up to 2 min", () => {
    render(
      <LatestSessionsPanel
        sessions={[session({ ms: 20_000 }), session({ userId: "u2", ms: 90_000 })]}
        now={NOW}
      />,
    );
    expect(screen.getByText("1 min, 12 answers · unit 2")).toBeTruthy();
    expect(screen.getByText("2 min, 12 answers · unit 2")).toBeTruthy();
  });

  it("leaves out the unit part when the person has no unit", () => {
    render(<LatestSessionsPanel sessions={[session({ unit: null })]} now={NOW} />);
    expect(screen.getByText("5 min, 12 answers")).toBeTruthy();
  });

  it("adds the started-a-lesson part", () => {
    render(<LatestSessionsPanel sessions={[session({ startedLesson: true })]} now={NOW} />);
    expect(screen.getByText("5 min, 12 answers · unit 2 · started a new lesson")).toBeTruthy();
  });

  it("calls a person without an email Guest", () => {
    render(<LatestSessionsPanel sessions={[session({ email: null })]} now={NOW} />);
    expect(screen.getByText("Guest")).toBeTruthy();
  });

  it("says so when there are no sessions", () => {
    render(<LatestSessionsPanel sessions={[]} now={NOW} />);
    expect(screen.getByText("No sessions yet.")).toBeTruthy();
  });
});
