"use client";

import dynamic from "next/dynamic";

import type { ReachUnit } from "../parts/lesson-reach-chart";

// The bars render in the browser only: a Workers Free request has 10 ms CPU. The
// placeholder has the chart's height (176 px bars plus the unit numbers).
const LessonReachChart = dynamic(
  () => import("../parts/lesson-reach-chart").then((m) => m.LessonReachChart),
  {
    ssr: false,
    loading: () => <div className="w-full" style={{ height: 176 + 24 }} />,
  },
);

export function LessonReachBrowser({ units }: { units: ReachUnit[] }) {
  return <LessonReachChart units={units} />;
}
