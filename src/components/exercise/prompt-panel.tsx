import { cn } from "cn";
import type { ReactNode } from "react";

import { poseFor } from "@/components/exercise/penguin-pose";
import type { FeedbackState } from "@/components/kit/feedback-badge";
import { Panel } from "@/components/kit/panel";
import { Penguin } from "@/components/kit/penguin";
import type { CaretRef, GlanceRequest } from "@/components/kit/use-live-eyes";

interface PromptPanelProps {
  /** Small grey line above the prompt, e.g. "Build it in Estonian". */
  label: string;
  /** The thing to translate or answer. */
  children: ReactNode;
  /** The result, if there is one. The penguin reacts to it. */
  state?: FeedbackState | undefined;
  /** The penguin's eyes follow the end of the text typed in this field. */
  caretRef?: CaretRef;
  /** A look at something, e.g. the tiles just placed. */
  glance?: GlanceRequest | undefined;
  /** One row: label left, the prompt (e.g. audio buttons) right. */
  compact?: boolean;
}

/** The exercise prompt: a panel with the living penguin peeking over its top edge. */
export function PromptPanel({
  label,
  children,
  state,
  caretRef,
  glance,
  compact = false,
}: PromptPanelProps) {
  return (
    <div className="pt-[22px]">
      <Panel
        className={cn(
          "relative",
          compact ? "flex items-center gap-3 p-4 text-left" : "text-center",
        )}
      >
        <span className="absolute top-[-6px] left-1/2 -translate-x-1/2 -translate-y-[60%]">
          <Penguin
            alive
            pose={poseFor(state)}
            size={52}
            {...(caretRef ? { caretRef } : {})}
            {...(glance ? { glance } : {})}
          />
        </span>
        <p
          className={cn(
            compact
              ? "text-ink m-0 flex-1 text-base font-semibold"
              : "text-ink-3 mt-3 mb-1 text-sm",
          )}
        >
          {label}
        </p>
        <p
          className={cn(
            "text-xl leading-tight font-semibold tracking-tight md:text-2xl",
            compact && "shrink-0",
          )}
        >
          {children}
        </p>
      </Panel>
    </div>
  );
}
