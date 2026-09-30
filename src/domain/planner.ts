// The session planner, ported from the old model.mjs. The domain never
// mutates, so a session is a value: the planner returns the next one and the
// controller records what was shown.
import type { SESSION_MINUTES } from "@/contracts/api";

const MINUTE_MS = 60_000;

type SessionMinutes = (typeof SESSION_MINUTES)[number];

// A session: { start, budget (ms, Infinity = open), seen: Set, lastTopic, extra: 0, soundDone: Set, dialoguesDone: Set }
export interface Session {
  readonly startMs: number;
  // Infinity for an open session.
  readonly budgetMs: number;
  // Item ids shown in this session.
  readonly seen: ReadonlySet<string>;
  // Topic tag of the last item shown, so the next one can vary it.
  readonly lastTopic: string | null;
  // Extras (dialogue, weak spots, sound drill) planned so far.
  readonly extraCount: number;
  // Sound tags drilled in this session.
  readonly soundDone: ReadonlySet<string>;
  // Dialogue ids played in this session.
  readonly dialoguesDone: ReadonlySet<string>;
  // Lesson ids introduced in this session, in order.
  readonly lessons: readonly string[];
}

// A fresh session of 5, 10 or 15 minutes, or open (null).
export function newSession(startMs: number, minutes: SessionMinutes | null): Session {
  return {
    startMs,
    budgetMs: minutes ? minutes * MINUTE_MS : Infinity,
    seen: new Set(),
    lastTopic: null,
    extraCount: 0,
    soundDone: new Set(),
    dialoguesDone: new Set(),
    lessons: [],
  };
}
