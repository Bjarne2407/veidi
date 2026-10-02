import { describe, expect, it } from "vitest";

import { type RawUnit, validateContent } from "./validate";

const tags = { "g:olema": "olema", "t:food": "Food", "s:o-oo": "o and õ" };

type Obj = Record<string, unknown>;

function item(id: string, extra: Obj = {}): Obj {
  return { id, et: "Ma olen siin", en: "I am here", tags: ["g:olema"], words: ["olema"], ...extra };
}

function unit(n: number, lessonId: string, items: Obj[], extra: Obj = {}, dialogue?: Obj): Obj {
  return {
    ...(dialogue ? { dialogue } : {}),
    unit: n,
    title: "T",
    goal: "G",
    lessons: [
      {
        id: lessonId,
        title: "L",
        situation: "S",
        grammar: "<p>g</p>",
        items,
        shadow: [],
        ...extra,
      },
    ],
  };
}

function run(units: Obj[], t: unknown = tags): string[] {
  const raw: RawUnit[] = units.map((data, i) => ({
    name: `unit-${String(i + 1).padStart(2, "0")}`,
    data,
  }));
  return validateContent(raw, t);
}

describe("validateContent", () => {
  it("accepts a valid unit and zero units", () => {
    expect(run([unit(1, "hello", [item("i-one")])])).toEqual([]);
    expect(run([])).toEqual([]);
  });

  it("reports a wrong unit number", () => {
    expect(run([unit(2, "hello", [item("i-one")])])).toEqual([
      "unit-01 / unit: expected unit number 1, got 2",
    ]);
  });

  it("reports a file name that does not match its position", () => {
    const errors = validateContent(
      [{ name: "unit-03", data: unit(1, "hello", [item("a")]) }],
      tags,
    );
    expect(errors).toEqual(["unit-03 / file: expected the file name unit-01"]);
  });

  it("reports a duplicate lesson id across units", () => {
    expect(run([unit(1, "hello", [item("a")]), unit(2, "hello", [item("b")])])).toEqual([
      "unit-02 / hello: duplicate lesson id",
    ]);
  });

  it("reports a duplicate item id across units", () => {
    expect(run([unit(1, "one", [item("a")]), unit(2, "two", [item("a")])])).toEqual([
      "unit-02 / a: duplicate item id",
    ]);
  });

  it("reports a duplicate dialogue id across units", () => {
    const dialogue = {
      id: "d1",
      title: "D",
      lines: [{ who: "A", et: "Tere", en: "Hi" }],
      questions: [],
    };
    expect(
      run([unit(1, "one", [item("a")], {}, dialogue), unit(2, "two", [item("b")], {}, dialogue)]),
    ).toEqual(["unit-02 / d1: duplicate dialogue id"]);
  });

  it("reports a sound pair with a tag that is not in tags.json", () => {
    const pairs = [
      {
        tag: "s:missing",
        words: [
          { et: "a", en: "a" },
          { et: "b", en: "b" },
        ],
      },
    ];
    expect(run([unit(1, "one", [item("a")], { sound: { note: "n", pairs } })])).toEqual([
      "unit-01 / one: sound pair has unknown tag s:missing",
    ]);
  });

  it("reports a sound pair tag that is not an s: tag", () => {
    const pairs = [
      {
        tag: "g:olema",
        words: [
          { et: "a", en: "a" },
          { et: "b", en: "b" },
        ],
      },
    ];
    const errors = run([unit(1, "one", [item("a")], { sound: { note: "n", pairs } })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^unit-01 \/ one: sound\.pairs\.0\.tag: /);
  });

  it("reports a sound pair without exactly two words", () => {
    const pairs = [{ tag: "s:o-oo", words: [{ et: "a", en: "a" }] }];
    const errors = run([unit(1, "one", [item("a")], { sound: { note: "n", pairs } })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^unit-01 \/ one: sound\.pairs\.0\.words: /);
  });

  it("reports an item tag that is not in tags.json", () => {
    expect(run([unit(1, "one", [item("a", { tags: ["g:nope"] })])])).toEqual([
      "unit-01 / a: unknown or sound tag g:nope",
    ]);
  });

  it("reports a sound tag on an item", () => {
    expect(run([unit(1, "one", [item("a", { tags: ["s:o-oo"] })])])).toEqual([
      "unit-01 / a: unknown or sound tag s:o-oo",
    ]);
  });

  it("reports a cloze that is not a whole word in et", () => {
    expect(run([unit(1, "one", [item("a", { cloze: "ol", hint: "be" })])])).toEqual([
      "unit-01 / a: cloze 'ol' is not a word in 'Ma olen siin'",
    ]);
  });

  it("accepts a cloze next to Estonian letters only as a whole word", () => {
    const ok = item("a", { et: "Ta on õpilane", cloze: "õpilane", hint: "student" });
    const bad = item("b", { et: "Ta on õpilane", cloze: "pilane", hint: "student" });
    expect(run([unit(1, "one", [ok, bad])])).toEqual([
      "unit-01 / b: cloze 'pilane' is not a word in 'Ta on õpilane'",
    ]);
  });

  it("reports a cloze without a hint", () => {
    expect(run([unit(1, "one", [item("a", { cloze: "olen" })])])).toEqual([
      "unit-01 / a: cloze without hint",
    ]);
  });

  it("reports a dialogue line missing a field", () => {
    const u = {
      ...unit(1, "one", [item("a")]),
      dialogue: {
        id: "dlg",
        title: "D",
        lines: [{ who: "A", et: "Tere" }],
        questions: [],
      },
    };
    const errors = run([u]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^unit-01 \/ dlg: lines\.0\.en: /);
  });

  it("reports a dialogue answer index out of range", () => {
    const u = {
      ...unit(1, "one", [item("a")]),
      dialogue: {
        id: "dlg",
        title: "D",
        lines: [{ who: "A", et: "Tere", en: "Hi" }],
        questions: [{ q: "Who?", options: ["A", "B"], answer: 2 }],
      },
    };
    expect(run([u])).toEqual(["unit-01 / dlg: questions.0: answer index out of range"]);
  });

  it("reports schema errors against the nearest item id", () => {
    const errors = run([unit(1, "one", [item("a", { en: "" })])]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^unit-01 \/ a: en: /);
  });

  it("reports a malformed tags file", () => {
    const errors = run([], { "bad tag": "x" });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^tags \/ /);
  });
});

// The lesson "hello" of unit-01 with the note in one of the two HTML fields.
const HTML_FIELDS = [
  { field: "grammar", withNote: (note: string): Obj => ({ grammar: note }) },
  { field: "sound.note", withNote: (note: string): Obj => ({ sound: { note } }) },
];

// The input, then how the error line names it: from "<" to the first
// whitespace or through the first ">".
const BAD_HTML = [
  { html: "<script>", named: "<script>" },
  { html: "<img src=x>", named: "<img" },
  { html: "<b onclick=x>", named: "<b" },
  { html: "<IMG SRC=x ONERROR=y>", named: "<IMG" },
  { html: "<b/onclick=x>", named: "<b/onclick=x>" },
  { html: "<svg/onload=x>", named: "<svg/onload=x>" },
  { html: "<img\nsrc=x onerror=y>", named: "<img" },
  { html: "<img src=x onerror=y <p>", named: "<img" },
  { html: "<B>", named: "<B>" },
  { html: "</b >", named: "</b" },
  { html: "<br>", named: "<br>" },
  { html: "1 < 2", named: "<" },
  { html: "<", named: "<" },
  { html: `<a href="https://example.com/a/long/path">`, named: "<a" },
  { html: "<averyveryverylongtagnamewithoutanend", named: "<averyveryverylongtagnam..." },
];

describe.each(HTML_FIELDS)("validateContent, HTML in $field", ({ field, withNote }) => {
  it.each(BAD_HTML)("reports $html with the unit, the lesson id and the tag", ({ html, named }) => {
    const note = `<p>a ${html} b</p>`;
    expect(run([unit(1, "hello", [item("a")], withNote(note))])).toEqual([
      `unit-01 / hello: ${field}: '${named}' is not one of the plain tags b, i, p, table, tr, td`,
    ]);
  });

  it("reports every tag that is not allowed, in order", () => {
    const note = "<p>a</p><script>x</script>";
    expect(run([unit(1, "hello", [item("a")], withNote(note))])).toEqual([
      `unit-01 / hello: ${field}: '<script>' is not one of the plain tags b, i, p, table, tr, td`,
      `unit-01 / hello: ${field}: '</script>' is not one of the plain tags b, i, p, table, tr, td`,
    ]);
  });

  it("accepts a note that uses all six plain tags", () => {
    const note = "<p>a <b>b</b> and <i>i</i> > c</p><table><tr><td>d</td></tr></table>";
    expect(run([unit(1, "hello", [item("a")], withNote(note))])).toEqual([]);
  });
});
