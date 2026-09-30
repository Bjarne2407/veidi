"use client";

import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "@/components/kit/use-reduced-motion";
import {
  FLIGHT_OPTIONS,
  flightDelta,
  flightKeyframes,
  type FlightRect,
} from "@/components/summary/bud-flight";

interface Options {
  flightFrom: FlightRect | undefined;
  onLand: (() => void) | undefined;
}

/**
 * Drives the summary flight. `landed` is true when today's state should show: at once
 * without a flight or under reduced motion, otherwise after the bud arrives.
 * `onLand` fires once either way.
 */
export function useBudFlight({ flightFrom, onLand }: Options) {
  const reduced = useReducedMotion();
  const [arrived, setArrived] = useState(false);
  const flyerRef = useRef<HTMLDivElement | null>(null);
  const flowerRef = useRef<HTMLSpanElement | null>(null);
  const onLandRef = useRef(onLand);
  const firedFor = useRef<FlightRect | null>(null);

  useEffect(() => {
    onLandRef.current = onLand;
  });

  useEffect(() => {
    if (!flightFrom) return;
    if (reduced) {
      if (firedFor.current !== flightFrom) {
        firedFor.current = flightFrom;
        onLandRef.current?.();
      }
      return;
    }
    const flyer = flyerRef.current;
    const flower = flowerRef.current;
    if (!flyer || !flower) return;
    const { dx, dy, s } = flightDelta(flightFrom, flower.getBoundingClientRect());
    const animation = flyer.animate(flightKeyframes(dx, dy, s), FLIGHT_OPTIONS);
    let live = true;
    animation.finished.then(
      () => {
        if (!live) return;
        setArrived(true);
        onLandRef.current?.();
      },
      () => undefined,
    );
    return () => {
      live = false;
      animation.cancel();
    };
  }, [flightFrom, reduced]);

  const landed = !flightFrom || reduced || arrived;
  return { landed, flying: !!flightFrom && !landed, flyerRef, flowerRef };
}
