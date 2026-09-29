# 02 content-build

Wave 1 · depends on 00 · lane `content tooling` · branch `pr/02-content-build` · coder `sonnet`

## Goal

`pnpm content:build` is the TypeScript port of the old `build.py`:
validates `content/unit-NN.json` against the Zod schema, checks stable item
IDs, fetches missing audio from Neurokõne into `public/audio/`, and emits
`src/generated/content.ts`. `pnpm content:check` validates without network.

## Owns

`scripts/content/**`, `content/tags.json`, `content/ids.lock.json`,
`src/generated/content.ts` (generated), `public/audio/**` (generated),
`package.json` scripts `content:build` and `content:check` only.

## Read first

- `docs/architecture.md` (content bullets, stable IDs) and Curriculum
  pipeline.
- Old `build.py`, `lessons/tags.json`, one old unit file (read only).
- `src/contracts/content.ts`.

## Steps

1. Validation port: every rule from `validate()` in `build.py` on top of
   the Zod schema (unit numbering, duplicate IDs, sound pairs, cloze is a
   word and has a hint, dialogue answer index) → verify: one failing
   fixture per rule, each producing a readable `unit-NN / id: message`.
2. Stable IDs: `content/ids.lock.json` lists every ID ever published. The
   check fails when an ID disappears without `removed: true` on its item →
   verify: fixture that drops an ID fails; marking it removed passes.
3. Word list coverage reads `content/_internal/eki-*.tsv` when present and
   prints a note, never fails, never writes the list anywhere → verify:
   runs with and without the directory.
4. Audio: same voices and hashing idea as `build.py` (four item voices,
   one pair voice, dialogue speaker map with no personal names), fetch
   from `api.tartunlp.ai/text-to-speech/v2`, convert with `ffmpeg` to
   m4a (not `afconvert`, CI runs Linux), delete stale clips → verify: a
   test with the fetch mocked writes the expected file names;
   `content:check` never touches the network.
5. Emit `src/generated/content.ts` (typed, `as const`, plus text → audio
   path map) → verify: `pnpm typecheck` passes with a two-unit fixture.
6. Seed `content/` with a tiny placeholder `unit-01.json` (two items) so
   the app builds before the content lane delivers → verify: `pnpm build`.

## Commits

`feat(content): unit validation` · `feat(content): stable id lock` ·
`feat(content): coverage note from internal lists` · `feat(content): audio
fetch` · `feat(content): typed content output` · `chore(content):
placeholder unit`.

## Done when

- `content:check` is wired into lefthook and CI (the gate row from 00).
- Running `content:build` twice changes nothing the second time.

## Escalate if

The TTS API is down or changed shape. Don't invent audio; leave the clip
missing and let `content:check` report it.
