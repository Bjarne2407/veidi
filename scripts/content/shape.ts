// pnpm content:check --shape and --strings: the course's shape as terminal lines.
// Items with removed: true are in no count, no lemma tally and no flag. An item
// counts toward the unit and lesson it sits in, whatever its id prefix says.
import path from "node:path";

import { type Item, type Unit, unitSchema } from "@/contracts/content";

import { checkIds, countNewIds, loadLock } from "./ids";
import { CONTENT_DIR, loadContent } from "./load";

// An item that brings this many new lemmas is flagged.
const FLAG_AT = 4;
const PATTERN_TAGS = ["g:modal-verbs", "g:liking", "g:place-words", "g:genitive-possession"];
const TIME_TAGS = ["g:time-expressions-cases", "g:simple-past", "g:future-with-present"];

interface LemmaUse {
  // The unit that introduces the lemma.
  unit: number;
  items: string[];
  // Used again in a unit after the one that introduces it.
  later: boolean;
}
interface ItemShape {
  item: Item;
  fresh: string[];
}
interface LessonShape {
  id: string;
  items: ItemShape[];
  // g: tags whose first live carrier in course order sits in this lesson.
  introduces: string[];
}
interface UnitShape {
  unit: number;
  lessons: LessonShape[];
}
interface Shape {
  units: UnitShape[];
  lemmas: Map<string, LemmaUse>;
}

// A words entry that starts with a capital letter is a proper name, never a lemma.
const isName = (word: string) => /^\p{Lu}/u.test(word);
const hasKind = (item: Item, prefix: string) => item.tags.some((t) => t.startsWith(prefix));
const list = (values: (string | number)[], sep = " ") =>
  values.length > 0 ? values.join(sep) : "-";
const liveItems = (u: UnitShape) => u.lessons.flatMap((l) => l.items.map((i) => i.item));
const phraseWords = (items: Item[]) =>
  items.reduce((n, i) => n + i.et.trim().split(/\s+/).length, 0);
const mean = (total: number, n: number) => (n > 0 ? total / n : 0).toFixed(2);

// Counts the item's lemmas and returns the ones no earlier live item had.
function tally(unit: number, item: Item, lemmas: Map<string, LemmaUse>): string[] {
  const fresh: string[] = [];
  for (const word of new Set(item.words)) {
    if (isName(word)) continue;
    const use = lemmas.get(word);
    if (use) {
      use.items.push(item.id);
      if (unit !== use.unit) use.later = true;
    } else {
      lemmas.set(word, { unit, items: [item.id], later: false });
      fresh.push(word);
    }
  }
  return fresh;
}

function buildShape(units: Unit[]): Shape {
  const lemmas = new Map<string, LemmaUse>();
  const seenTags = new Set<string>();
  const shaped = units.map((u) => ({
    unit: u.unit,
    lessons: u.lessons.map((lesson) => {
      const live = lesson.items.filter((i) => !i.removed);
      const items = live.map((item) => ({ item, fresh: tally(u.unit, item, lemmas) }));
      const introduces: string[] = [];
      for (const tag of live.flatMap((i) => i.tags)) {
        if (!tag.startsWith("g:") || seenTags.has(tag)) continue;
        seenTags.add(tag);
        introduces.push(tag);
      }
      return { id: lesson.id, items, introduces };
    }),
  }));
  return { units: shaped, lemmas };
}

function lessonLines({ units }: Shape): string[] {
  return units.flatMap((u) =>
    u.lessons.flatMap((l) => {
      const fresh = l.items.flatMap((i) => i.fresh);
      const marker = l.introduces.length > 0 ? `, introduces ${l.introduces.join(" ")}` : "";
      return [
        `${l.id} (unit ${u.unit}): items ${l.items.length}, new lemmas ${fresh.length}${marker}`,
        `  ids: ${list(l.items.map((i) => i.item.id))}`,
        `  new: ${list(fresh)}`,
      ];
    }),
  );
}

function idLines({ units }: Shape): string[] {
  return units.flatMap((u) => u.lessons.flatMap((l) => l.items.map((i) => `${l.id} ${i.item.id}`)));
}

function itemLines({ units }: Shape): string[] {
  return units.flatMap((u) =>
    u.lessons.flatMap((l) =>
      l.items.map(
        ({ item, fresh }) =>
          `${item.id} new ${fresh.length}${fresh.length >= FLAG_AT ? " flagged" : ""}`,
      ),
    ),
  );
}

// Item count per g: tag, then the pattern items that also carry a time tag.
function tagLines(items: Item[]): string[] {
  const counts = new Map<string, number>();
  for (const tag of items.flatMap((i) => i.tags)) {
    if (tag.startsWith("g:")) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  const withTime = items.filter((i) => TIME_TAGS.some((t) => i.tags.includes(t)));
  return [
    ...[...counts].sort().map(([tag, n]) => `  tag ${tag} ${n}`),
    ...PATTERN_TAGS.map(
      (tag) => `  time ${tag} ${withTime.filter((i) => i.tags.includes(tag)).length}`,
    ),
  ];
}

function unitLines({ units, lemmas }: Shape): string[] {
  const lastUnit = units.at(-1)?.unit;
  return units.flatMap((u) => {
    const items = liveItems(u);
    const mine = [...lemmas.values()].filter((use) => use.unit === u.unit);
    const back = mine.filter((use) => use.later).length;
    const share = mine.length > 0 ? Math.round((back / mine.length) * 100) : 0;
    const sizes = u.lessons.map((l) => l.items.length);
    const fresh = u.lessons.map((l) => l.items.reduce((n, i) => n + i.fresh.length, 0));
    const names = new Set(items.flatMap((i) => i.words.filter(isName)));
    const summary = [
      `lessons ${u.lessons.length}`,
      `items ${items.length} (${list(sizes, ", ")})`,
      `new lemmas ${mine.length} (${list(fresh, ", ")})`,
      `mean phrase length ${mean(phraseWords(items), items.length)}`,
      u.unit === lastUnit ? "no later unit yet" : `back in a later unit ${back} (${share}%)`,
      `single-use ${mine.filter((use) => use.items.length === 1).length}`,
    ];
    return [
      `unit ${u.unit}: ${summary.join(", ")}`,
      `  introduces: ${list(u.lessons.flatMap((l) => l.introduces))}`,
      `  names: ${list([...names].sort())}`,
      ...tagLines(items),
    ];
  });
}

// Lemmas in exactly one live item, under the unit that introduces them.
function singleUseLines({ units, lemmas }: Shape): string[] {
  const single = [...lemmas].filter(([, use]) => use.items.length === 1);
  return units.flatMap((u) => {
    const mine = single.filter(([, use]) => use.unit === u.unit);
    return [
      `unit ${u.unit}: ${mine.length}`,
      ...mine.map(([lemma, use]) => `  ${lemma} ${list(use.items)}`),
    ];
  });
}

function untaggedLines({ units }: Shape): string[] {
  const items = units.flatMap(liveItems);
  return ["t:", "g:"].flatMap((prefix) => {
    const missing = items.filter((i) => !hasKind(i, prefix));
    return [`without ${prefix} ${missing.length}`, ...missing.map((i) => `  ${i.id}`)];
  });
}

function totalLines({ units, lemmas }: Shape): string[] {
  const items = units.flatMap(liveItems);
  const uses = [...lemmas.values()];
  const lastUnit = units.at(-1)?.unit;
  const earlier = uses.filter((use) => use.unit !== lastUnit);
  const fresh = units.flatMap((u) => u.lessons.flatMap((l) => l.items.map((i) => i.fresh.length)));
  return [
    `units ${units.length}`,
    `lessons ${units.reduce((n, u) => n + u.lessons.length, 0)}`,
    `live items ${items.length}`,
    `lemmas ${lemmas.size}`,
    `proper names ${new Set(items.flatMap((i) => i.words.filter(isName))).size}`,
    `single-use ${uses.filter((use) => use.items.length === 1).length}`,
    `back in a later unit ${earlier.filter((use) => use.later).length} of ${earlier.length}`,
    `mean phrase length ${mean(phraseWords(items), items.length)}`,
    `grammar tags ${units.flatMap((u) => u.lessons.flatMap((l) => l.introduces)).length}`,
    `flagged ${fresh.filter((n) => n >= FLAG_AT).length}`,
    `without t: ${items.filter((i) => !hasKind(i, "t:")).length}`,
    `without g: ${items.filter((i) => !hasKind(i, "g:")).length}`,
  ];
}

const SECTIONS = [
  ["lessons", lessonLines],
  ["ids", idLines],
  ["items", itemLines],
  ["units", unitLines],
  ["single-use lemmas", singleUseLines],
  ["untagged", untaggedLines],
  ["totals", totalLines],
] as const;

// Each section is a "== name ==" header, its lines, then a blank line.
export function shapeReport(units: Unit[]): string[] {
  const shape = buildShape(units);
  return SECTIONS.flatMap(([name, lines]) => [`== ${name} ==`, ...lines(shape), ""]).slice(0, -1);
}

// The sorted set of live et, alt, cloze and shadow strings.
export function liveStrings(units: Unit[]): string[] {
  const out = new Set<string>();
  for (const lesson of units.flatMap((u) => u.lessons)) {
    for (const item of lesson.items) {
      if (item.removed) continue;
      out.add(item.et);
      for (const alt of item.alt ?? []) out.add(alt);
      if (item.cloze !== undefined) out.add(item.cloze);
    }
    for (const line of lesson.shadow) out.add(line);
  }
  return [...out].sort();
}

// Reads a content directory without verifyContent(), which only knows content/.
function loadUnits(dir: string): { units: Unit[]; newIds: number } {
  const units = loadContent(dir).units.map(({ name, data }) => {
    const parsed = unitSchema.safeParse(data);
    if (parsed.success) return parsed.data;
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(`${name} / file: ${issues.join("; ")}`);
  });
  const lock = loadLock(dir);
  const errors = checkIds(lock, units);
  if (errors.length > 0) throw new Error(errors.join("\n"));
  return { units, newIds: countNewIds(lock, units) };
}

// The lines to print for --shape or --strings, or undefined when neither is asked for.
export function shapeCommand(argv: string[]): string[] | undefined {
  const shape = argv.includes("--shape");
  const strings = argv.includes("--strings");
  const at = argv.indexOf("--content");
  if (shape && strings) throw new Error("use --shape or --strings, not both");
  if (!shape && !strings) {
    if (at !== -1) throw new Error("--content needs --shape or --strings");
    return undefined;
  }
  const given = at === -1 ? undefined : argv[at + 1];
  if (at !== -1 && (given === undefined || given.startsWith("--"))) {
    throw new Error("--content needs a directory");
  }
  const { units, newIds } = loadUnits(given === undefined ? CONTENT_DIR : path.resolve(given));
  if (strings) return liveStrings(units);
  return [...shapeReport(units), `ids not in the lock ${newIds}`];
}
