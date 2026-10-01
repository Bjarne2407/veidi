import { clientEnv } from "@/client/env";

/** Keep in step with `version` in package.json; app-version.test.ts fails on drift. */
const VERSION = "0.1.0";

/** "0.1.0 (a1b2c3d)": the app version and the short commit the build came from. */
export function appVersion(): string {
  return `${VERSION} (${clientEnv.NEXT_PUBLIC_COMMIT.slice(0, 7)})`;
}
