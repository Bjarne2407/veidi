// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Tag } from "./tag";

afterEach(cleanup);

describe("Tag", () => {
  it("shows its text on the plain tone by default", () => {
    render(<Tag>Open</Tag>);
    expect(screen.getByText("Open").className).toContain("bg-paper-3");
  });

  it("uses the warn tone when asked", () => {
    render(<Tag tone="warn">Wrong</Tag>);
    expect(screen.getByText("Wrong").className).toContain("bg-almost-soft");
  });
});
