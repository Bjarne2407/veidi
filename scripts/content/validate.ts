// Content validation: the Zod schema plus the cross-file rules from the old build.py.
// Pure: raw units and tags in, error lines out ("unit-NN / id: message").
import type { z } from "zod";

import { type Item, tagLabelsSchema, type Unit, unitSchema } from "@/contracts/content";

export interface RawUnit {
  name: string;
  data: unknown;
}

const WORD_CHAR = String.raw`\p{L}\p{N}_`;

function isWholeWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  return new RegExp(`(?<![${WORD_CHAR}])${escaped}(?![${WORD_CHAR}])`, "u").test(text);
}

function hasId(value: unknown): value is { id: string } {
  return (
    typeof value === "object" && value !== null && "id" in value && typeof value.id === "string"
  );
}

// Walk the issue path into the raw data and report against the nearest id.
function describeIssue(name: string, data: unknown, issue: z.core.$ZodIssue): string {
  let node: unknown = data;
  let where = "";
  let rest: string[] = [];
  for (const key of issue.path) {
    node = typeof node === "object" && node !== null ? Reflect.get(node, key) : undefined;
    if (hasId(node)) {
      where = node.id;
      rest = [];
    } else {
      rest.push(String(key));
    }
  }
  if (!where) {
    where = issue.path.length > 0 ? issue.path.join(".") : "unit";
    rest = [];
  }
  const field = rest.length > 0 ? `${rest.join(".")}: ` : "";
  return `${name} / ${where}: ${field}${issue.message}`;
}

interface Seen {
  lessons: Set<string>;
  items: Set<string>;
  dialogues: Set<string>;
}

type Err = (where: string, msg: string) => void;

function checkItem(item: Item, tags: Set<string>, seen: Seen, err: Err) {
  if (seen.items.has(item.id)) err(item.id, "duplicate item id");
  seen.items.add(item.id);
  for (const tag of item.tags) {
    if (!tags.has(tag) || tag.startsWith("s:")) err(item.id, `unknown or sound tag ${tag}`);
  }
  if (item.cloze !== undefined) {
    if (!isWholeWord(item.et, item.cloze)) {
      err(item.id, `cloze '${item.cloze}' is not a word in '${item.et}'`);
    }
    if (!item.hint) err(item.id, "cloze without hint");
  }
}

// The only tags a grammar or sound note may use (audit R31): the page renders
// these fields as HTML. The list binds stage C9: a tag C9 needs is added
// here by C9 or escalated.
const HTML_TAGS = ["b", "i", "p", "table", "tr", "td"];
const PLAIN_TAGS = HTML_TAGS.flatMap((tag) => [`<${tag}>`, `</${tag}>`]);
const NAMED_TAG_MAX = 24;

// How an error line names a refused "<": up to the first whitespace or
// through the first ">", cut when long.
function nameTag(rest: string): string {
  const named = /^<[^\s>]*>?/.exec(rest)?.[0] ?? "<";
  return named.length > NAMED_TAG_MAX ? `${named.slice(0, NAMED_TAG_MAX)}...` : named;
}

// No parser: every "<" must begin one of the twelve exact strings, so no
// attribute, no other tag and no other spelling of a tag gets through.
function checkHtml(where: string, field: string, html: string, err: Err) {
  for (let at = html.indexOf("<"); at !== -1; at = html.indexOf("<", at + 1)) {
    if (PLAIN_TAGS.some((tag) => html.startsWith(tag, at))) continue;
    const named = nameTag(html.slice(at));
    err(where, `${field}: '${named}' is not one of the plain tags ${HTML_TAGS.join(", ")}`);
  }
}

function checkUnit(name: string, unit: Unit, tags: Set<string>, seen: Seen): string[] {
  const errors: string[] = [];
  const err = (where: string, msg: string) => errors.push(`${name} / ${where}: ${msg}`);

  if (unit.dialogue) {
    if (seen.dialogues.has(unit.dialogue.id)) err(unit.dialogue.id, "duplicate dialogue id");
    seen.dialogues.add(unit.dialogue.id);
  }
  for (const lesson of unit.lessons) {
    if (seen.lessons.has(lesson.id)) err(lesson.id, "duplicate lesson id");
    seen.lessons.add(lesson.id);
    checkHtml(lesson.id, "grammar", lesson.grammar, err);
    if (lesson.sound) checkHtml(lesson.id, "sound.note", lesson.sound.note, err);
    for (const pair of lesson.sound?.pairs ?? []) {
      if (!tags.has(pair.tag)) err(lesson.id, `sound pair has unknown tag ${pair.tag}`);
    }
    for (const item of lesson.items) checkItem(item, tags, seen, err);
  }
  return errors;
}

export function validateContent(units: RawUnit[], rawTags: unknown): string[] {
  const errors: string[] = [];

  const tagResult = tagLabelsSchema.safeParse(rawTags);
  if (!tagResult.success) {
    for (const issue of tagResult.error.issues) {
      errors.push(`tags / ${issue.path.join(".") || "file"}: ${issue.message}`);
    }
  }
  const tags = new Set(tagResult.success ? Object.keys(tagResult.data) : []);
  const seen: Seen = { lessons: new Set(), items: new Set(), dialogues: new Set() };

  units.forEach(({ name, data }, index) => {
    const expected = index + 1;
    const fileNumber = /^unit-(\d+)$/.exec(name)?.[1];
    if (fileNumber === undefined || Number(fileNumber) !== expected) {
      errors.push(
        `${name} / file: expected the file name unit-${String(expected).padStart(2, "0")}`,
      );
    }
    const parsed = unitSchema.safeParse(data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) errors.push(describeIssue(name, data, issue));
      return;
    }
    if (parsed.data.unit !== expected) {
      errors.push(`${name} / unit: expected unit number ${expected}, got ${parsed.data.unit}`);
    }
    errors.push(...checkUnit(name, parsed.data, tags, seen));
  });

  return errors;
}
