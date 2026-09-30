import type { ProgressPageProps } from "@/components/progress/progress-page";

const hrefs = {
  backHref: "#",
  todayHref: "#",
  progressHref: "#",
  reportHref: "#",
  privacyHref: "#",
  deleteHref: "#",
};

/** The returning learner from round 5 screen 11. */
export const returningLearner: ProgressPageProps = {
  ...hrefs,
  streak: {
    days: 4,
    longest: 9,
    petalsThisWeek: 4,
    weeks: [
      { label: "7 Sep", petals: 7 },
      { label: "14 Sep", petals: 5 },
      { label: "21 Sep", petals: 7 },
      { label: "This week", petals: 4 },
    ],
  },
  phrasesLearned: 86,
  unitsDone: 3,
  minutesThisWeek: 52,
  weakSkills: [
    { name: "Partitive singular", examples: "kohvi, teed", strength: 0.35 },
    { name: "Hearing õ", examples: "kõrv, korv", strength: 0.48 },
    { name: "Numbers", examples: "kaks, kolm", strength: 0.55 },
  ],
  units: [
    { number: 1, name: "Meeting people", state: "done" },
    { number: 2, name: "Survival phrases", state: "done" },
    { number: 3, name: "Café and restaurant", state: "done" },
    { number: 4, name: "Shopping", state: "active", steadyPct: 60, petals: 4 },
    {
      number: 5,
      name: "Prices and paying",
      state: "locked",
      unlockHint: "Opens when unit 4 is 70% steady",
    },
  ],
};

/** Day one, from the round 5 empty-state mockup. */
export const dayOne: ProgressPageProps = {
  ...hrefs,
  streak: { days: 0, longest: 0, petalsThisWeek: 0, weeks: [] },
  phrasesLearned: 6,
  unitsDone: 0,
  minutesThisWeek: 4,
  weakSkills: [],
  units: [
    { number: 1, name: "Meeting people", state: "active", steadyPct: 5, petals: 1 },
    {
      number: 2,
      name: "Survival phrases",
      state: "locked",
      unlockHint: "Opens when unit 1 is 70% steady",
    },
    { number: 3, name: "Café and restaurant", state: "locked", unlockHint: "Opens after unit 2" },
  ],
};

/** A returning learner whose streak broke: days 0, but the record and weeks remain. */
export const brokenStreak: ProgressPageProps = {
  ...returningLearner,
  streak: {
    days: 0,
    longest: 9,
    petalsThisWeek: 3,
    weeks: [
      { label: "7 Sep", petals: 7 },
      { label: "14 Sep", petals: 5 },
      { label: "21 Sep", petals: 7 },
      { label: "This week", petals: 3 },
    ],
  },
};
