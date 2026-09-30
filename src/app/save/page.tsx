import type { Metadata } from "next";

import { SaveProgressWithAuth } from "@/components/save-progress/save-progress-with-auth";

export const metadata: Metadata = {
  title: "Save your progress",
};

// The phrase count comes with replay (plan 14); until then the sub-line has none.
export default function SavePage() {
  return <SaveProgressWithAuth />;
}
