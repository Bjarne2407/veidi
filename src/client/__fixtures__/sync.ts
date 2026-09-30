import { v7 as uuidv7 } from "uuid";

import type { ProgressEvent } from "@/contracts/events";

export function lesson(n: number): ProgressEvent {
  return {
    id: uuidv7(),
    at: 1_700_000_000_000 + n,
    offsetMin: 180,
    kind: "lesson",
    ref: "unit-01-lesson-01",
    data: {},
  };
}

type Listener = () => void;
export function fakeTarget(): {
  addEventListener: (t: string, l: Listener) => void;
  removeEventListener: (t: string, l: Listener) => void;
  fire: (t: string) => void;
} {
  const map = new Map<string, Set<Listener>>();
  return {
    addEventListener: (t, l) => {
      map.set(t, (map.get(t) ?? new Set()).add(l));
    },
    removeEventListener: (t, l) => {
      map.get(t)?.delete(l);
    },
    fire: (t) => {
      map.get(t)?.forEach((l) => {
        l();
      });
    },
  };
}

export const ok = (): Response => new Response(JSON.stringify({ inserted: 1 }), { status: 200 });
