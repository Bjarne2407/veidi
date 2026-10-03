---
paths:
  - "src/components/**"
  - "src/app/**/*.tsx"
  - "src/app/globals.css"
---

# UI rules

- `docs/design/mockups/round-5.html` is the reference for every screen,
  `round-6.html` for feel. When `docs/design/spec.md` and the HTML
  disagree, the HTML wins. Never edit anything under `docs/design/`.
  The new lesson screen is the exception (UX8): its reference is
  `docs/plans/44-lesson-intro-mockup.html`.
  The admin is the other exception (UX9): its reference is
  `docs/plans/45-admin-dashboard-mockup.html`, it may be 1280 px wide, and
  its tables have a hairline between rows.
  Home, the unit list on Progress, the session top bar's label and the
  lesson page are the third (P17): their reference is
  `docs/plans/51-lesson-or-review-mockup.html`.
- Tokens only: `bg-paper-2`, `text-ink-2`, `bg-brand`… (lint rejects
  arbitrary colours). Brand is `--brand*`; shadcn keeps `--accent`.
- Correct is cornflower, never green. Sentence case. No drop shadows except
  the word tile's bottom edge. Touch targets at least 44 px.
- Phone first (375 px), then `md:` and `lg:`. Server Components by default,
  `"use client"` only on the leaf that needs it, no `useEffect` for
  derivable state.
- `prefers-reduced-motion`: animations drop to instant; vibration stays.
- No third-party requests (fonts via `next/font`, no CDNs): lint checks
  `fetch`, review checks the rest.
- One exported component per file, file name kebab-case.
- Copy is a product decision: use the mockup's words. Missing copy is an
  escalation, not an invention.
