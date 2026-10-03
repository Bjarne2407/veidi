// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { HardestPhrasesPanel } from "./hardest-phrases-panel";

afterEach(cleanup);

const row = (n: number, over = {}) => ({
  itemId: `item-${n}`,
  et: `eesti ${n}`,
  en: `english ${n}`,
  attempts: 8,
  wrong: 6,
  ...over,
});

describe("HardestPhrasesPanel", () => {
  it("shows the first three rows with Estonian, English, attempts and rate", () => {
    render(
      <HardestPhrasesPanel
        rows={[row(1), row(2, { attempts: 3, wrong: 1 }), row(3, { wrong: 4 }), row(4)]}
      />,
    );
    expect(screen.getByText("eesti 1").getAttribute("lang")).toBe("et");
    expect(screen.getByText("english 1")).toBeTruthy();
    expect(screen.getByText("75%")).toBeTruthy();
    expect(screen.getByText("33%")).toBeTruthy();
    expect(screen.getByText("3 attempts")).toBeTruthy();
    expect(screen.queryByText("eesti 4")).toBeNull();
    expect(screen.getByRole("link", { name: "Content" }).getAttribute("href")).toBe(
      "/admin/content",
    );
  });

  it("shows the item id and no English for an item that left the content", () => {
    render(<HardestPhrasesPanel rows={[row(1, { et: null, en: null })]} />);
    expect(screen.getByText("item-1").getAttribute("lang")).toBeNull();
    expect(screen.queryByText("english 1")).toBeNull();
  });

  it("says so when there are no rows", () => {
    render(<HardestPhrasesPanel rows={[]} />);
    expect(
      screen.getByText("No phrases with 5 or more attempts and a wrong answer yet."),
    ).toBeTruthy();
  });
});
