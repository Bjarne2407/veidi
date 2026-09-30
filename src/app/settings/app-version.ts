import { clientEnv } from "@/client/env";

import { version } from "../../../package.json";

/** "0.1.0 (a1b2c3d)": the package version and the short commit the build came from. */
export function appVersion(): string {
  return `${version} (${clientEnv.NEXT_PUBLIC_COMMIT.slice(0, 7)})`;
}
