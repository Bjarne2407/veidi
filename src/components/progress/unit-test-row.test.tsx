// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UnitTestRow } from "./unit-test-row";

describe("UnitTestRow", () => {
  it("offers Start as a link to the intro while the test is offered", () => {
    render(<UnitTestRow test={{ state: "offered", href: "/x" }} unit={2} hidden={false} />);
    expect(screen.getByText("To pass: 16 of 20")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start the unit 2 test" }).getAttribute("href")).toBe(
      "/x",
    );
  });

  it("shows the score with halves once passed and has no Start", () => {
    render(<UnitTestRow test={{ state: "passed", score: 17.5 }} unit={2} hidden={false} />);
    expect(screen.getByText("Passed, 17.5 of 20")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says Passed alone when the score is not known", () => {
    render(<UnitTestRow test={{ state: "passed" }} unit={2} hidden={false} />);
    expect(screen.getByText("Passed")).toBeTruthy();
  });

  it("says Again tomorrow after a failed try, with no Start", () => {
    render(<UnitTestRow test={{ state: "tomorrow" }} unit={2} hidden={false} />);
    expect(screen.getByText("Again tomorrow")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
