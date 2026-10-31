// The unit test's screen states, outside the client module so the server page can map them.
export type TestStateId =
  | "home-test"
  | "home-test-tomorrow"
  | "test-intro"
  | "test-question"
  | "result-pass"
  | "result-fail"
  | "result-out-pass"
  | "result-out-fail"
  | "progress-tests"
  | "first-visit-test-out"
  | "home-sync-halted"
  | "session-sync-halted";

export const TEST_STATES: readonly (readonly [TestStateId, string])[] = [
  ["home-test", "Home, a unit test is offered"],
  ["home-test-tomorrow", "Home, the unit test again tomorrow"],
  ["test-intro", "Unit test intro"],
  ["test-question", "Unit test, a question"],
  ["result-pass", "Unit test result, passed"],
  ["result-fail", "Unit test result, not yet"],
  ["result-out-pass", "Test-out result, passed"],
  ["result-out-fail", "Test-out result, not yet"],
  ["progress-tests", "Progress, tests and test-out"],
  ["first-visit-test-out", "First visit with the test-out line"],
  ["home-sync-halted", "Home, not saved: log in again"],
  ["session-sync-halted", "Exercise top bar, not saved: log in again"],
];
