"use client";

import dynamic from "next/dynamic";

import type { DailyOverview } from "@/server/admin/overview-daily";

import type { AnswersMode } from "./answers-mode";

// Recharts renders in the browser only: it is heavy for a Workers Free request (10 ms
// CPU). The placeholder has the chart's height so the page does not jump.
const AnswersBars = dynamic(() => import("./answers-bars").then((m) => m.AnswersBars), {
  ssr: false,
  loading: () => <div className="h-[150px] w-full lg:h-[212px]" />,
});

export function AnswersBarsLoader({ data, mode }: { data: DailyOverview[]; mode: AnswersMode }) {
  return <AnswersBars data={data} mode={mode} />;
}
