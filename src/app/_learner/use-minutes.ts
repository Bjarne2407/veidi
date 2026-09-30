"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Minutes } from "@/components/home/minutes-picker";
import { DEFAULT_SESSION_MINUTES, type Settings, settingsSchema } from "@/contracts/api";

const SETTINGS_URL = "/api/settings";

/** The settings value (null = open) as the picker's value. */
export function toMinutes(minutes: Settings["minutes"]): Minutes {
  return minutes ?? "open";
}

/** The picker's value as the settings value, and as `newSession`'s argument. */
export function fromMinutes(minutes: Minutes): Settings["minutes"] {
  return minutes === "open" ? null : minutes;
}

async function loadSettings(): Promise<Settings> {
  const res = await fetch(SETTINGS_URL);
  if (!res.ok) throw new Error(`settings ${String(res.status)}`);
  return settingsSchema.parse(await res.json());
}

// The last length picked in this page life. It wins over a fetch, so the session route
// starts with what home showed even when the save is still in flight or failed.
let lastChosen: Minutes | null = null;

/** Test only: forget the choice made in this page life. */
export function resetLastChosenMinutes(): void {
  lastChosen = null;
}

export interface UseMinutes {
  minutes: Minutes;
  /** True once the saved value has arrived (or failed to); until then `minutes` is the default. */
  isLoaded: boolean;
  /** Optimistic: the choice shows at once, the save follows. A failed save keeps the choice. */
  setMinutes: (minutes: Minutes) => void;
}

/** The learner's usual session length, kept in `/api/settings`. Shared by home, session and settings. */
export function useMinutes(): UseMinutes {
  const [minutes, setLocal] = useState<Minutes>(lastChosen ?? DEFAULT_SESSION_MINUTES);
  const [isLoaded, setLoaded] = useState(lastChosen !== null);
  const chosen = useRef(lastChosen !== null);
  const settings = useRef<Promise<Settings> | null>(null);

  useEffect(() => {
    const request = loadSettings();
    settings.current = request;
    request
      .then((saved) => {
        // A choice made while loading wins over the saved one.
        if (!chosen.current) setLocal(toMinutes(saved.minutes));
      })
      .catch((error: unknown) => {
        console.warn("Could not load settings", error);
      })
      .finally(() => {
        setLoaded(true);
      });
  }, []);

  const setMinutes = useCallback((next: Minutes) => {
    chosen.current = true;
    lastChosen = next;
    setLocal(next);
    void (async () => {
      try {
        // PUT takes the whole object: keep the saved retention.
        const current = await settings.current;
        if (!current) return;
        const res = await fetch(SETTINGS_URL, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...current, minutes: fromMinutes(next) }),
        });
        if (!res.ok) throw new Error(`settings ${String(res.status)}`);
        settings.current = Promise.resolve({ ...current, minutes: fromMinutes(next) });
      } catch (error) {
        console.warn("Could not save the session length", error);
      }
    })();
  }, []);

  return { minutes, isLoaded, setMinutes };
}
