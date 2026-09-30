// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FeedbackState } from "@/components/kit/feedback-badge";

import { useResultFeedback } from "./use-result-feedback";

interface Props {
  state: FeedbackState | undefined;
  cb: (s: FeedbackState) => void;
}

describe("result feedback", () => {
  it("does nothing while there is no result", () => {
    const onFeedback = vi.fn();
    renderHook(() => {
      useResultFeedback(undefined, onFeedback);
    });
    expect(onFeedback).not.toHaveBeenCalled();
  });

  it("fires once with the state when a result arrives, not on later renders", () => {
    const first = vi.fn();
    const start: Props = { state: undefined, cb: first };
    const second = vi.fn();
    const { rerender } = renderHook(
      ({ state, cb }: Props) => {
        useResultFeedback(state, cb);
      },
      { initialProps: start },
    );
    rerender({ state: "wrong", cb: first });
    rerender({ state: "wrong", cb: second });
    rerender({ state: "wrong", cb: second });
    expect(first).toHaveBeenCalledExactlyOnceWith("wrong");
    expect(second).not.toHaveBeenCalled();
  });

  it("fires again for the next card's result", () => {
    const onFeedback = vi.fn();
    const { rerender } = renderHook(
      ({ state, cb }: Props) => {
        useResultFeedback(state, cb);
      },
      { initialProps: { state: "correct", cb: onFeedback } },
    );
    rerender({ state: undefined, cb: onFeedback });
    rerender({ state: "almost", cb: onFeedback });
    expect(onFeedback.mock.calls).toEqual([["correct"], ["almost"]]);
  });
});
