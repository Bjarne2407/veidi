import type { ReactNode } from "react";

import { Panel } from "@/components/kit/panel";
import { Penguin, type PenguinPose } from "@/components/kit/penguin";

interface PromptPanelProps {
  /** Small grey line above the prompt, e.g. "Build it in Estonian". */
  label: string;
  /** The thing to translate or answer. */
  children: ReactNode;
  pose?: PenguinPose;
}

/** The exercise prompt: a panel with the penguin peeking over its top edge. */
export function PromptPanel({ label, children, pose = "neutral" }: PromptPanelProps) {
  return (
    <div className="pt-[22px]">
      <Panel className="relative text-center">
        <span className="absolute top-[-6px] left-1/2 -translate-x-1/2 -translate-y-[60%]">
          <Penguin pose={pose} size={52} />
        </span>
        <p className="text-ink-3 mt-3 mb-1 text-sm">{label}</p>
        <p className="text-xl leading-tight font-semibold tracking-tight">{children}</p>
      </Panel>
    </div>
  );
}
