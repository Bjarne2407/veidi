import type { Metadata } from "next";

import { ProgressEntry } from "./progress-entry";

export const metadata: Metadata = {
  title: "Progress",
};

export default function ProgressRoute() {
  return <ProgressEntry />;
}
