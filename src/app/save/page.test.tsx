// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import SavePage, { generateMetadata } from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/components/save-progress/auth-actions", () => ({
  sendCode: vi.fn(),
  verifyCode: vi.fn(),
}));

afterEach(cleanup);

const login = { searchParams: Promise.resolve({ mode: "login" }) };
const plain = { searchParams: Promise.resolve({}) };

describe("save page", () => {
  it("titles the document Log in in log-in mode", async () => {
    expect((await generateMetadata(login)).title).toBe("Log in");
  });

  it("titles the document Save your progress otherwise", async () => {
    expect((await generateMetadata(plain)).title).toBe("Save your progress");
  });

  it("shows the Log in heading and no Not now in log-in mode", async () => {
    render(await SavePage(login));
    expect(screen.getByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(screen.queryByText("Not now")).toBeNull();
  });
});
