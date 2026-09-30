"use client";

import { useState } from "react";

import { FlowerMeter } from "@/components/kit/flower-meter";

const STATIC = [0, 3 / 7, 1];

/** Kit-only demo: fixed meters plus one that steps a petal at a time. */
export function FlowerMeterDemo() {
  const [step, setStep] = useState(0);
  return (
    <div className="flex flex-col gap-4">
      {STATIC.map((p) => (
        <FlowerMeter key={p} progress={p} />
      ))}
      <div className="flex items-center gap-3">
        <FlowerMeter progress={step / 7} />
        <button
          type="button"
          className="border-rule text-ink min-h-11 rounded-btn border-2 px-4 font-semibold"
          onClick={() => {
            setStep((s) => (s + 1) % 8);
          }}
        >
          +1
        </button>
      </div>
    </div>
  );
}
