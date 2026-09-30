import type { Dialogue } from "@/contracts/content";

import { DIALOGUE_FIXTURE } from "./lesson";

/** The café dialogue with two questions; the right answers are index 1 and index 0. */
export const QUIZ_DIALOGUE_FIXTURE: Dialogue = {
  ...DIALOGUE_FIXTURE,
  questions: [
    { q: "What does the customer order?", options: ["Tea", "Coffee", "Juice"], answer: 1 },
    { q: "How much does it cost?", options: ["Two euros", "Three euros"], answer: 0 },
  ],
};
