// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StatusBox } from "./status-box";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

describe("StatusBox", () => {
  it("shows the mode, the switch and the mail count against the budget", () => {
    const { container } = render(<StatusBox mode="invite" mailToday={27} />);
    expect(screen.getByText("Invite only")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Anyone can sign up" })).toBeTruthy();
    expect(screen.getByText("Mail today 27 of 270")).toBeTruthy();
    expect(container.querySelector<HTMLElement>(".bg-brand")?.style.width).toBe("10%");
  });

  it("shows Public when sign-up is open", () => {
    render(<StatusBox mode="public" mailToday={0} />);
    expect(screen.getByText("Public")).toBeTruthy();
  });
});
