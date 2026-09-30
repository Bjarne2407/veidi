import { cn } from "cn";

const PATHS = {
  back: { width: 2.2, d: <path d="M15 5l-7 7 7 7" /> },
  lock: {
    width: 2,
    d: (
      <>
        <rect x="5" y="11" width="14" height="9" rx="2.5" />
        <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
      </>
    ),
  },
  chart: { width: 2.2, d: <path d="M6 20v-8M12 20V5M18 20v-5" /> },
  sliders: {
    width: 2,
    d: (
      <>
        <path d="M4 7h9M19 7h1M4 17h3M13 17h7" />
        <circle cx="16" cy="7" r="2.5" />
        <circle cx="10" cy="17" r="2.5" />
      </>
    ),
  },
};

/** Round 5 icon map, the glyphs the home and progress bars need. */
export function HomeIcon({ name, className }: { name: keyof typeof PATHS; className?: string }) {
  const { width, d } = PATHS[name];
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5", className)}
    >
      {d}
    </svg>
  );
}
