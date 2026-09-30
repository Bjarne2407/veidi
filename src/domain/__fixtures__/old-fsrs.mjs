// Read-only parity fixture: learn-estonian/app/fsrs.mjs from the old app, prettier-formatted,
// logic untouched. Do not edit.
/* eslint-disable max-lines-per-function -- copied fixture, kept as the old app wrote it */
// FSRS-6 scheduler, ported from py-fsrs (open-spaced-repetition/py-fsrs, fsrs/scheduler.py).
// Pure functions, no DOM: tested against py-fsrs in the scratchpad.
//
// A card is a plain object:
//   { state: "learning" | "review" | "relearning", step, S, D, due (ms), last (ms) }
// A brand-new card is { state: "learning", step: 0, S: null, D: null }.

export const W = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835,
  0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];
export const AGAIN = 1,
  HARD = 2,
  GOOD = 3,
  EASY = 4;

const MIN = 60e3,
  DAY = 86400e3;
const S_MIN = 0.001;

export function scheduler({
  w = W,
  retention = 0.9,
  learningSteps = [1 * MIN, 10 * MIN],
  relearningSteps = [10 * MIN],
  maxInterval = 36500,
  fuzz = true,
  random = Math.random,
  // Whole days between two timestamps. py-fsrs uses floor(elapsed / 24h); the app
  // passes calendar days instead so a review at 21:00 and one at 08:00 are a day apart.
  elapsedDays = (from, to) => Math.floor((to - from) / DAY),
} = {}) {
  const DECAY = -w[20];
  const FACTOR = 0.9 ** (1 / DECAY) - 1;
  const clampD = (d) => Math.min(Math.max(d, 1), 10);
  const clampS = (s) => Math.max(s, S_MIN);

  const initS = (g) => clampS(w[g - 1]);
  const initD = (g, clamp = true) => {
    const d = w[4] - Math.exp(w[5] * (g - 1)) + 1;
    return clamp ? clampD(d) : d;
  };

  function retrievability(card, now) {
    if (card.last == null || card.S == null) return 0;
    const t = Math.max(0, elapsedDays(card.last, now));
    return (1 + (FACTOR * t) / card.S) ** DECAY;
  }
  function nextInterval(S) {
    const ivl = pyRound((S / FACTOR) * (retention ** (1 / DECAY) - 1));
    return Math.min(Math.max(ivl, 1), maxInterval);
  }
  function shortTermS(S, g) {
    let inc = Math.exp(w[17] * (g - 3 + w[18])) * S ** -w[19];
    if (g >= HARD) inc = Math.max(inc, 1);
    return clampS(S * inc);
  }
  function nextD(D, g) {
    const delta = -(w[6] * (g - 3));
    const damped = D + ((10 - D) * delta) / 9;
    return clampD(w[7] * initD(EASY, false) + (1 - w[7]) * damped);
  }
  function nextS(D, S, R, g) {
    if (g === AGAIN) {
      const longTerm = w[11] * D ** -w[12] * ((S + 1) ** w[13] - 1) * Math.exp((1 - R) * w[14]);
      const shortTerm = S / Math.exp(w[17] * w[18]);
      return clampS(Math.min(longTerm, shortTerm));
    }
    const hard = g === HARD ? w[15] : 1,
      easy = g === EASY ? w[16] : 1;
    return clampS(
      S *
        (1 +
          Math.exp(w[8]) * (11 - D) * S ** -w[9] * (Math.exp((1 - R) * w[10]) - 1) * hard * easy),
    );
  }
  function fuzzDays(days) {
    if (!fuzz || days < 2.5) return days;
    let delta = 1;
    for (const [start, end, factor] of [
      [2.5, 7, 0.15],
      [7, 20, 0.1],
      [20, Infinity, 0.05],
    ])
      delta += factor * Math.max(Math.min(days, end) - start, 0);
    let lo = Math.max(2, pyRound(days - delta));
    const hi = Math.min(pyRound(days + delta), maxInterval);
    lo = Math.min(lo, hi);
    return Math.min(pyRound(random() * (hi - lo + 1) + lo), maxInterval);
  }

  // Memory update shared by all states: first review, same-day, or normal.
  function updateMemory(card, g, now, sameDay) {
    if (card.S == null || card.D == null) {
      card.S = initS(g);
      card.D = initD(g);
      return;
    }
    card.S = sameDay ? shortTermS(card.S, g) : nextS(card.D, card.S, retrievability(card, now), g);
    card.D = nextD(card.D, g);
  }

  // Learning and relearning share their step logic, only the step list differs.
  function stepThrough(card, g, steps) {
    if (steps.length === 0 || (card.step >= steps.length && g >= HARD)) return graduate(card);
    if (g === AGAIN) {
      card.step = 0;
      return steps[0];
    }
    if (g === HARD) {
      if (card.step === 0) return steps.length === 1 ? steps[0] * 1.5 : (steps[0] + steps[1]) / 2;
      return steps[card.step];
    }
    if (g === GOOD) {
      if (card.step + 1 === steps.length) return graduate(card);
      card.step += 1;
      return steps[card.step];
    }
    return graduate(card);
  }
  function graduate(card) {
    card.state = "review";
    card.step = null;
    return nextInterval(card.S) * DAY;
  }

  function review(prev, g, now) {
    const card = { ...prev };
    const sameDay = card.last != null && elapsedDays(card.last, now) < 1;
    let ms;
    if (card.state === "learning") {
      updateMemory(card, g, now, sameDay);
      ms = stepThrough(card, g, learningSteps);
    } else if (card.state === "review") {
      card.S = sameDay
        ? shortTermS(card.S, g)
        : nextS(card.D, card.S, retrievability(card, now), g);
      card.D = nextD(card.D, g);
      if (g === AGAIN && relearningSteps.length) {
        card.state = "relearning";
        card.step = 0;
        ms = relearningSteps[0];
      } else ms = nextInterval(card.S) * DAY;
    } else if (card.state === "relearning") {
      updateMemory(card, g, now, sameDay);
      ms = stepThrough(card, g, relearningSteps);
    } else throw new Error("unknown state " + card.state);
    if (card.state === "review") ms = fuzzDays(Math.round(ms / DAY)) * DAY;
    card.due = now + ms;
    card.last = now;
    return card;
  }

  return { review, retrievability, nextInterval, initS, initD, fuzzDays };
}

export function newCard() {
  return { state: "learning", step: 0, S: null, D: null, due: null, last: null };
}

// Python's round(): half to even. Matters for matching py-fsrs exactly.
function pyRound(x) {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}
