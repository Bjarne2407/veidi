import { fireEvent, screen } from "@testing-library/react";

/** A lesson has at most a dozen screens; more means the button never shows. */
const MAX_SCREENS = 20;

/** Presses "Continue" through the new lesson's cards until the phrases, with "Practice these". */
export function toPhrases() {
  for (let n = 0; n < MAX_SCREENS; n += 1) {
    if (screen.queryByRole("button", { name: "Practice these" })) return;
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  }
  throw new Error('"Practice these" never showed in the new lesson');
}

/** Goes through the cards, then presses "Practice these". */
export function practiseLesson() {
  toPhrases();
  fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
}
