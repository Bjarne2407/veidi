// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Wordmark } from "./wordmark";

afterEach(cleanup);

describe("Wordmark", () => {
  it("renders Veidi with a seven-petal flower", () => {
    const { container } = render(<Wordmark />);
    expect(screen.getByText("Veidi")).toBeTruthy();
    expect(container.querySelectorAll("[data-petal='filled']")).toHaveLength(7);
  });
});
