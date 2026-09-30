import { LivePenguin, type LivePenguinProps } from "@/components/kit/live-penguin";
import { PenguinArt } from "@/components/kit/penguin-art";

export type PenguinPose = "neutral" | "happy" | "encourage" | "asleep" | "cover";

export type PenguinProps = LivePenguinProps & {
  /** Eyes, blinks and taps. Use on exercise and first-visit screens, not on decoration. */
  alive?: boolean;
};

/**
 * The mascot. Static and server-safe by default; with `alive` it renders a client
 * component that follows targets with its eyes, blinks and answers taps.
 */
export function Penguin({ alive, ...props }: PenguinProps) {
  if (alive) return <LivePenguin {...props} />;
  const { pose, size, title, className } = props;
  return <PenguinArt pose={pose} size={size} title={title} className={className} />;
}
