"use client";

import dynamic from "next/dynamic";

import type { ReachUnit } from "../parts/lesson-reach-chart";

const HEIGHT = 190;

// The bars render in the browser only: a Workers Free request has 10 ms CPU. The
// placeholder has the chart's height (bars plus the unit labels).
const LessonReachChart = dynamic(
  () => import("../parts/lesson-reach-chart").then((m) => m.LessonReachChart),
  {
    ssr: false,
    loading: () => <div className="w-full" style={{ height: HEIGHT + 24 }} />,
  },
);

export function ReachBrowser({ units }: { units: ReachUnit[] }) {
  return <LessonReachChart units={units} height={HEIGHT} unitWord spaced />;
}
