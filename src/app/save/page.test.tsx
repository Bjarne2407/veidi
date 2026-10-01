// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { SAVE_COPY } from "@/components/save-progress/copy";

import SavePage, { generateMetadata } from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/components/save-progress/auth-actions", () => ({
  sendCode: vi.fn(),
  verifyCode: vi.fn(),
}));

vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));

beforeEach(() => {
  vi.mocked(authClient.useSession).mockReturnValue({
    data: null,
    isPending: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
});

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

  it("shows the Keep your progress heading and Not now in plain mode", async () => {
    render(await SavePage(plain));
    expect(screen.getByRole("heading", { name: SAVE_COPY.emailTitle })).toBeTruthy();
    expect(screen.getByText(SAVE_COPY.notNow)).toBeTruthy();
  });
});
