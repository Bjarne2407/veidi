import type { FeedbackState } from "@/components/kit/feedback-badge";
import type { PenguinPose } from "@/components/kit/penguin";

/** How the penguin reacts to a result: happy when right, encouraging on a typo, covering its eyes when wrong. */
export function poseFor(state: FeedbackState | undefined): PenguinPose {
  if (state === "correct") return "happy";
  if (state === "almost") return "encourage";
  if (state === "wrong") return "cover";
  return "neutral";
}
