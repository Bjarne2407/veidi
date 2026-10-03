// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CreateInviteForm } from "./create-invite-form";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("CreateInviteForm", () => {
  it("posts the label and max uses (default 1), clears the form and refreshes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    render(<CreateInviteForm />);
    const label = screen.getByLabelText<HTMLInputElement>("Label");
    const maxUses = screen.getByLabelText<HTMLInputElement>("Max uses");
    expect(maxUses.value).toBe("1");
    fireEvent.change(label, { target: { value: "Anna" } });
    fireEvent.change(maxUses, { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Create invite" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"label":"Anna","maxUses":5}',
    });
    expect(label.value).toBe("");
    expect(maxUses.value).toBe("1");
  });

  it("sends one request when the button is tapped twice while the first is in flight", async () => {
    let finish: (res: Response) => void = () => undefined;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<CreateInviteForm />);
    fireEvent.change(screen.getByLabelText("Label"), { target: { value: "Anna" } });
    const button = screen.getByRole("button", { name: "Create invite" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(button.hasAttribute("disabled")).toBe(true);
    finish(Response.json({}));
    await waitFor(() => {
      expect(button.hasAttribute("disabled")).toBe(false);
    });
  });

  it("keeps the form and does not refresh when the route fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "bad_request" }, { status: 400 })),
    );
    render(<CreateInviteForm />);
    fireEvent.change(screen.getByLabelText("Label"), { target: { value: "Anna" } });
    fireEvent.click(screen.getByRole("button", { name: "Create invite" }));
    await waitFor(() => {
      expect(vi.mocked(fetch)).toHaveBeenCalled();
    });
    expect(screen.getByLabelText<HTMLInputElement>("Label").value).toBe("Anna");
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
