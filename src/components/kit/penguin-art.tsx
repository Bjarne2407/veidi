import { cn } from "cn";
import type { ReactNode, Ref } from "react";

import { FlowerPetals } from "@/components/kit/flower-petals";
import type { PenguinPose } from "@/components/kit/penguin";

export interface PenguinArtProps {
  pose: PenguinPose;
  size: number;
  /** Gives the svg `role="img"` and this label. Without it the svg is hidden from assistive tech. */
  title?: string | undefined;
  className?: string | undefined;
  ref?: Ref<SVGSVGElement>;
}

const F_DOWN = "M23 50 q-10 10 -7 27 q8 -4 9 -15 z";
const F_UP = "M24 50 q-12 -5 -15 -19 q11 1 17 11 z";
const ARM = "M23 58 C21 46 29 37 40 33.5 C47 32 50 38 47 42.5 C42 46 33 48 29 60 Z";

const BODY = "fill-pg-body";
const BEAK = "fill-pg-beak";
const BELLY = "fill-pg-belly";
const EYE_STROKE = "stroke-pg-eye fill-none";

function Mirror({ children }: { children: ReactNode }) {
  return <g transform="translate(100 0) scale(-1 1)">{children}</g>;
}

function Eyes({ pose }: { pose: PenguinPose }) {
  if (pose === "happy") {
    return (
      <path
        d="M38 40 q4 -5 8 0 M54 40 q4 -5 8 0"
        strokeWidth={3}
        strokeLinecap="round"
        className={EYE_STROKE}
      />
    );
  }
  if (pose === "asleep" || pose === "cover") {
    return (
      <path
        d="M38 38.5 q4 3.5 8 0 M54 38.5 q4 3.5 8 0"
        strokeWidth={2.6}
        strokeLinecap="round"
        className={EYE_STROKE}
      />
    );
  }
  // The live penguin moves the pupils and blinks the eyes.
  return (
    <g className="pg-eyes">
      <g className="pg-pupils">
        <circle cx={42} cy={38.5} r={4.2} className="fill-pg-eye" />
        <circle cx={58} cy={38.5} r={4.2} className="fill-pg-eye" />
        <circle cx={43.4} cy={37} r={1.3} className="fill-white" />
        <circle cx={59.4} cy={37} r={1.3} className="fill-white" />
      </g>
    </g>
  );
}

function RaisedFlipper() {
  return <path d={F_UP} className={BODY} />;
}

function Flippers({ pose }: { pose: PenguinPose }) {
  if (pose === "cover") return null;
  const left = <path d={pose === "happy" ? F_UP : F_DOWN} className={BODY} />;
  let right: ReactNode = <path d={F_DOWN} className={BODY} />;
  if (pose === "happy") right = <RaisedFlipper />;
  if (pose === "encourage") {
    right = (
      <g className="pg-wave">
        <RaisedFlipper />
        <line
          x1={9}
          y1={31}
          x2={10}
          y2={25}
          strokeWidth={1.6}
          strokeLinecap="round"
          className="stroke-pg-body"
        />
        <FlowerPetals cx={10} cy={20} r={5} filled={7} centerClass="fill-pg-eye" />
      </g>
    );
  }
  return (
    <>
      {left}
      <Mirror>{right}</Mirror>
    </>
  );
}

function HeadFlower({ pose }: { pose: PenguinPose }) {
  if (pose === "encourage") return null;
  const flower =
    pose === "asleep" ? (
      <g transform="rotate(35 72 18)">
        <FlowerPetals cx={72} cy={18} r={6} filled={7} centerClass="fill-pg-eye" />
      </g>
    ) : (
      <FlowerPetals cx={71} cy={16} r={6} filled={7} centerClass="fill-pg-eye" />
    );
  return <g className="pg-head">{flower}</g>;
}

function Sleep() {
  return (
    <>
      <text
        className="pg-zz fill-brand"
        x={12}
        y={22}
        fontFamily="system-ui"
        fontWeight={700}
        fontSize={13}
      >
        z
      </text>
      <text
        className="pg-zz two fill-brand"
        x={4}
        y={8}
        fontFamily="system-ui"
        fontWeight={700}
        fontSize={10}
      >
        z
      </text>
    </>
  );
}

function CoverArms() {
  return (
    <>
      <path d={ARM} className={BODY} />
      <Mirror>
        <path d={ARM} className={BODY} />
      </Mirror>
    </>
  );
}

/** The mascot drawing, ported from round 6. Flat colours from the pg-* tokens, no outlines. */
export function PenguinArt({ pose, size, title, className, ref }: PenguinArtProps) {
  const a11y = title ? { role: "img", "aria-label": title } : { "aria-hidden": true };
  return (
    <svg
      ref={ref}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      data-pose={pose}
      className={cn(`pg-${pose}`, className)}
      {...a11y}
    >
      <g className="pg-body-g">
        <rect x={33} y={87} width={13} height={7} rx={3.5} className={BEAK} />
        <rect x={54} y={87} width={13} height={7} rx={3.5} className={BEAK} />
        <Flippers pose={pose} />
        <rect x={22} y={12} width={56} height={80} rx={28} className={BODY} />
        <circle cx={41.5} cy={39} r={11.5} className={BELLY} />
        <circle cx={58.5} cy={39} r={11.5} className={BELLY} />
        <rect x={32} y={40} width={36} height={46} rx={18} className={BELLY} />
        <Eyes pose={pose} />
        <rect x={45} y={45} width={10} height={5.5} rx={2.75} className={BEAK} />
        <HeadFlower pose={pose} />
        {pose === "cover" && <CoverArms />}
      </g>
      {pose === "asleep" && <Sleep />}
    </svg>
  );
}
