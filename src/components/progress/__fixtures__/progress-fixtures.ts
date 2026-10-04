import type { ProgressPageProps } from "@/components/progress/progress-page";
import type { LessonView } from "@/components/progress/progress-types";

// Lesson titles of units 1 to 5 as they are in content/.
const TITLES: Record<number, readonly string[]> = {
  1: ["Hello and goodbye", "Please, thank you, sorry", "Sorry, I don't understand"],
  2: ["I, you, he, she", "Sina or teie", "We, they and where we are from"],
  3: ["Yes or no: kas", "Who, what, where, when", "Numbers, age and class questions"],
  4: [
    "I live, you work: verb endings",
    "Saying no, and verbs that change",
    "Come, wait, look: commands",
  ],
  5: [
    "One bag, two bags: the plural",
    "Big, small, new, old: describing things",
    "Red, black, green: colors and clothes",
  ],
};

/** Unit `unit`'s three lessons, the first `learned` of them introduced. */
const lessons = (unit: number, learned: number): LessonView[] =>
  (TITLES[unit] ?? []).map((title, i) => ({
    id: `u0${String(unit)}-${String(i + 1)}`,
    title,
    learned: i < learned,
  }));

const hrefs = {
  backHref: "#",
  todayHref: "#",
  progressHref: "#",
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
    { number: 1, name: "Meeting people", state: "done", lessons: lessons(1, 3) },
    { number: 2, name: "Survival phrases", state: "done", lessons: lessons(2, 3) },
    { number: 3, name: "Café and restaurant", state: "done", lessons: lessons(3, 3) },
    {
      number: 4,
      name: "Shopping",
      state: "active",
      steadyPct: 60,
      petals: 4,
      lessons: lessons(4, 2),
    },
    {
      number: 5,
      name: "Prices and paying",
      state: "locked",
      unlockHint: "Opens after the unit 4 test",
      lessons: lessons(5, 0),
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
    {
      number: 1,
      name: "Meeting people",
      state: "active",
      steadyPct: 5,
      petals: 1,
      lessons: lessons(1, 1),
    },
    {
      number: 2,
      name: "Survival phrases",
      state: "locked",
      unlockHint: "Opens after the unit 1 test",
      lessons: lessons(2, 0),
    },
    {
      number: 3,
      name: "Café and restaurant",
      state: "locked",
      unlockHint: "Opens after the unit 2 test",
      lessons: lessons(3, 0),
    },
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
