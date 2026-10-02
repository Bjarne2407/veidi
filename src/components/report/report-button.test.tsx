// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { postReport } from "./post-report";
import { ReportButton } from "./report-button";

vi.mock("next/navigation", () => ({ usePathname: () => "/learn" }));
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

describe("report button", () => {
  it("is an icon button named Report a mistake", () => {
    render(<ReportButton />);
    const button = screen.getByRole("button", { name: "Report a mistake" });
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(button.textContent).toBe("");
  });

  it("is a pill with the flag and the visible words Report a mistake", () => {
    render(<ReportButton variant="pill" />);
    const button = screen.getByRole("button", { name: "Report a mistake" });
    expect(button.textContent).toBe("Report a mistake");
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(button.querySelector("svg")?.getAttribute("class")).toContain("size-4");
  });

  it("opens the sheet with the phrase quote and posts the item, mode and answer", async () => {
    render(
      <ReportButton
        phrase={{ et: "Kas sa räägid inglise keelt?", en: "Do you speak English?" }}
        itemId="w-tere"
        mode="produce"
        answer="kas sa"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Report a mistake" }));
    expect(screen.getByText("Kas sa räägid inglise keelt?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Audio sounds wrong" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    await screen.findByText("Report sent");
    expect(postReport).toHaveBeenCalledWith({
      itemId: "w-tere",
      category: "audio",
      note: "",
      context: {
        itemId: "w-tere",
        mode: "produce",
        answer: "kas sa",
        path: "/learn",
        appVersion: "test-commit",
      },
    });
  });

  it("uses closeLabel on the success state", async () => {
    render(<ReportButton closeLabel="Back to the card" />);
    fireEvent.click(screen.getByRole("button", { name: "Report a mistake" }));
    fireEvent.click(screen.getByRole("button", { name: "Other" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    await screen.findByRole("button", { name: "Back to the card" });
  });
});
