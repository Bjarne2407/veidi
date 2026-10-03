import { type RefObject, useEffect } from "react";

/** The field opens ready to type. Pass `false` to leave focus alone. */
export function useFocusOnMount(ref: RefObject<HTMLElement | null>, enabled: boolean | undefined) {
  useEffect(() => {
    if (enabled !== false) ref.current?.focus({ preventScroll: true });
  }, [ref, enabled]);
}
