// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { KeyBadge } from "./key-badge";

afterEach(cleanup);

describe("KeyBadge", () => {
  it("renders its key", () => {
    render(<KeyBadge>Enter</KeyBadge>);
    expect(screen.getByText("Enter").tagName).toBe("KBD");
  });
});
