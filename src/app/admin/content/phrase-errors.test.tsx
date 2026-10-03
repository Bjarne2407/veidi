// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PhraseErrors } from "./phrase-errors";

afterEach(cleanup);

describe("PhraseErrors", () => {
  it("shows the phrase marked as Estonian with its counts and rate", () => {
    render(
      <PhraseErrors
        rows={[{ itemId: "a", phrase: "Tere", attempts: 8, wrong: 2, openReports: 0, rate: 25 }]}
      />,
    );
    expect(screen.getByText("Tere").getAttribute("lang")).toBe("et");
    const item = screen.getByRole("listitem");
    for (const label of ["Attempts", "Wrong", "Error rate"]) {
      expect(item.textContent).toContain(label);
    }
    expect(item.textContent).toContain("8");
    expect(item.textContent).toContain("25%");
  });

  it("shows the raw id for an item no longer in the content", () => {
    render(
      <PhraseErrors
        rows={[
          { itemId: "old-1", phrase: "old-1", attempts: 5, wrong: 5, openReports: 0, rate: 100 },
        ]}
      />,
    );
    expect(screen.getByText("old-1")).toBeTruthy();
  });

  it("says so when there are no rows", () => {
    render(<PhraseErrors rows={[]} />);
    expect(
      screen.getByText("No phrases with 5 or more attempts and a wrong answer yet."),
    ).toBeTruthy();
  });
});
