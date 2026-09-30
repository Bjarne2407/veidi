// Testing Library cleans up after each test only when vitest's globals are on;
// they are off, so the ui project registers it here. Without it every
// rendered hook stays mounted and its timers fire after jsdom is torn down.
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});
