"use client";

import { useState } from "react";

import { TileTray } from "@/components/kit/tile-tray";

// Round 5, exercise 4: "I don't understand."
const WORDS = ["saa", "on", "Ma", "aru", "sa", "ei"];

export function TileTrayDemo() {
  const [value, setValue] = useState<number[]>([]);
  return <TileTray words={WORDS} value={value} onChange={setValue} />;
}
