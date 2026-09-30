// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FeedbackLink } from "./feedback-link";
import { postReport } from "./post-report";

vi.mock("next/navigation", () => ({ usePathname: () => "/progress" }));
// The build commit is set in CI (NEXT_PUBLIC_COMMIT), so pin it here.
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "test-commit" } }));
vi.mock("./post-report", () => ({ postReport: vi.fn() }));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.mocked(postReport)
    .mockReset()
    .mockResolvedValue({ id: "6f9619ff-8b86-4d11-b42d-00c04fc964ff" });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("feedback link", () => {
  it("is a button named Report a mistake", () => {
    render(<FeedbackLink />);
    expect(screen.getByRole("button", { name: "Report a mistake" }).textContent).toBe(
      "Report a mistake",
    );
  });

  it("opens a sheet without a quote and posts a null item with only path and version", async () => {
    render(<FeedbackLink />);
    fireEvent.click(screen.getByRole("button", { name: "Report a mistake" }));
    expect(document.querySelector("b")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "App bug" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    await screen.findByText("Report sent");
    expect(postReport).toHaveBeenCalledWith({
      itemId: null,
      category: "bug",
      note: "",
      context: { path: "/progress", appVersion: "test-commit" },
    });
  });
});
