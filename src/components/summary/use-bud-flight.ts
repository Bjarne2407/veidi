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
 * `onLand` fires once when the bud lands, or at once without a flight or under
 * reduced motion, and never after unmount.
 */
export function useBudFlight({ flightFrom, onLand }: Options) {
  const reduced = useReducedMotion();
  const [arrived, setArrived] = useState(false);
  const flyerRef = useRef<HTMLDivElement | null>(null);
  const flowerRef = useRef<HTMLSpanElement | null>(null);
  const onLandRef = useRef(onLand);
  const fired = useRef(false);
  // Key the effect on the numbers, not the object, so an equal rect never restarts the flight.
  const has = flightFrom !== undefined;
  const left = flightFrom?.left ?? 0;
  const top = flightFrom?.top ?? 0;
  const width = flightFrom?.width ?? 0;
  const height = flightFrom?.height ?? 0;

  useEffect(() => {
    onLandRef.current = onLand;
  });

  useEffect(() => {
    const land = () => {
      if (fired.current) return;
      fired.current = true;
      onLandRef.current?.();
    };
    if (!has || reduced) {
      land();
      return;
    }
    const flyer = flyerRef.current;
    const flower = flowerRef.current;
    let live = true;
    // A cancel from the browser rejects `finished` while we are still live. Show today's state anyway.
    const arrive = () => {
      if (!live) return;
      setArrived(true);
      land();
    };
    if (!flyer || !flower) {
      // Nothing to fly: show today's state rather than stall on yesterday's.
      void Promise.resolve().then(arrive);
      return () => {
        live = false;
      };
    }
    const { dx, dy, s } = flightDelta({ left, top, width, height }, flower.getBoundingClientRect());
    const animation = flyer.animate(flightKeyframes(dx, dy, s), FLIGHT_OPTIONS);
    animation.finished.then(arrive, arrive);
    return () => {
      live = false;
      animation.cancel();
    };
  }, [has, left, top, width, height, reduced]);

  const landed = !has || reduced || arrived;
  return { landed, flying: has && !landed, flyerRef, flowerRef };
}
