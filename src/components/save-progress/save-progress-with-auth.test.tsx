// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sendCode, verifyCode } from "./auth-actions";
import { SaveProgressWithAuth } from "./save-progress-with-auth";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("./auth-actions", () => ({
  sendCode: vi.fn().mockResolvedValue({ ok: true }),
  verifyCode: vi.fn().mockResolvedValue({ ok: true }),
}));

/** Fires an event inside act and lets the handler's promise settle. */
async function settled(fire: () => void) {
  await act(async () => {
    fire();
    await Promise.resolve();
  });
}

afterEach(cleanup);

describe("SaveProgressWithAuth", () => {
  it("signs in with the code and replaces the page with home", async () => {
    render(<SaveProgressWithAuth />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    expect(sendCode).toHaveBeenCalledWith("alex@example.com");
    await settled(() => {
      fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "481516" } });
    });
    expect(verifyCode).toHaveBeenCalledWith("alex@example.com", "481516");
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("in log-in mode titles the screen Log in, hides Not now and lands on home", async () => {
    replace.mockClear();
    render(<SaveProgressWithAuth login />);
    expect(screen.getByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(screen.queryByText("Not now")).toBeNull();
    expect(screen.queryByText("I already have an account")).toBeNull();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    await settled(() => {
      fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "481516" } });
    });
    expect(replace).toHaveBeenCalledWith("/");
  });
});
