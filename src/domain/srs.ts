// FSRS-6 behind a thin interface, so nothing else sees ts-fsrs types
// (decision A10). Interface frozen in plan 00; plan 01 implements it.
import { DEFAULT_RETENTION } from "@/contracts/api";
import type { Rating } from "@/contracts/events";
import type { SrsCard } from "@/contracts/progress";

// A brand-new card: learning, step 0, no memory state yet.
export function newCard(): SrsCard {
  throw new Error("not implemented (plan 01)");
}

// The card after a review at atMs. seed (the answer event id) makes fuzz
// deterministic, so replaying the log always gives the same intervals.
export function review(
  _card: SrsCard,
  _rating: Rating,
  _atMs: number,
  _seed: string,
  _retention: number = DEFAULT_RETENTION,
): SrsCard {
  throw new Error("not implemented (plan 01)");
}

// Probability of recall at atMs, 0 for a card never reviewed.
export function retrievability(_card: SrsCard, _atMs: number): number {
  throw new Error("not implemented (plan 01)");
}
