const PATHS = {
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

/** Round 5 icon map, the two glyphs the app bar needs. */
export function HomeIcon({ name }: { name: keyof typeof PATHS }) {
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
      className="size-5"
    >
      {d}
    </svg>
  );
}
