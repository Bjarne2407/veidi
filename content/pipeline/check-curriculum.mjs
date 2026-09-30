#!/usr/bin/env node
// Checks the YAML block at the end of curriculum.md against sequence.md and tags.json.
// Usage: node content/pipeline/check-curriculum.mjs [curriculum.md] [sequence.md] [tags.json]
// stdout: one number (problems found). stderr: the problems and the unit count.
// Exit 1 if the number is not 0.
//
// The curriculum block is a strict YAML subset, parsed here by hand:
//   units:
//     - unit: 1
//       level: A1
//       title: Some title
//       grammar: [g-a, g-b]
//       topics: [t-a]
// The sequence block is the one check-sequence.mjs reads (points with level, prereqs).

import { readFileSync } from "node:fs";

const curPath = process.argv[2] ?? "content/pipeline/curriculum.md";
const seqPath = process.argv[3] ?? "content/pipeline/sequence.md";
const tagPath = process.argv[4] ?? "content/tags.json";
const problems = [];
const fail = (msg) => problems.push(msg);
const bail = (msg) => {
  console.error(msg);
  console.log("1");
  process.exit(1);
};

const lastBlock = (path) => {
  const lines = readFileSync(path, "utf8").split("\n");
  let start = -1;
  let end = -1;
  for (const [i, line] of lines.entries()) {
    if (line.trim() === "```yaml") {
      start = i;
      end = -1;
    } else if (start >= 0 && end < 0 && line.trim() === "```") {
      end = i;
    }
  }
  if (start < 0 || end < 0) bail(`${path}: no closed \`\`\`yaml block found`);
  return { lines, start, end };
};

const parseList = (raw, ln) => {
  const m = /^\[(.*)\]$/.exec(raw.trim());
  if (!m) {
    fail(`line ${ln}: expected a [a, b] list, got: ${raw}`);
    return null;
  }
  const inner = m[1].trim();
  return inner === "" ? [] : inner.split(",").map((s) => s.trim());
};

// Sequence: id -> { index, level, prereqs }
const seqPoints = new Map();
{
  const { lines, start, end } = lastBlock(seqPath);
  let section = null;
  let cur = null;
  for (let i = start + 1; i < end; i++) {
    const line = lines[i];
    if (line === "topics:" || line === "points:") {
      section = line.slice(0, -1);
      continue;
    }
    if (section !== "points") continue;
    const s = /^  - id: (\S+)$/.exec(line);
    if (s) {
      cur = { index: seqPoints.size, level: null, prereqs: [] };
      seqPoints.set(s[1], cur);
      continue;
    }
    const kv = /^    (\w+): (.*)$/.exec(line);
    if (!kv || !cur) continue;
    if (kv[1] === "level") cur.level = kv[2].trim();
    if (kv[1] === "prereqs") cur.prereqs = parseList(kv[2], i + 1) ?? [];
  }
}
if (seqPoints.size === 0) bail(`${seqPath}: no points parsed`);

// Curriculum
const units = [];
{
  const { lines, start, end } = lastBlock(curPath);
  let section = null;
  let cur = null;
  const KEYS = new Set(["level", "title", "grammar", "topics"]);
  for (let i = start + 1; i < end; i++) {
    const ln = i + 1;
    const line = lines[i];
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    if (line === "units:") {
      section = "units";
      continue;
    }
    if (section !== "units") {
      fail(`line ${ln}: content outside units: ${line}`);
      continue;
    }
    const s = /^  - unit: (\d+)$/.exec(line);
    if (s) {
      cur = { unit: Number(s[1]), line: ln };
      units.push(cur);
      continue;
    }
    const kv = /^    (\w+): (.*)$/.exec(line);
    if (!kv || !cur) {
      fail(`line ${ln}: cannot parse: ${line}`);
      continue;
    }
    const [, key, val] = kv;
    if (!KEYS.has(key)) fail(`line ${ln}: unknown key: ${key}`);
    else if (key in cur) fail(`line ${ln}: duplicate key ${key} in unit ${cur.unit}`);
    else if (key === "level" || key === "title") cur[key] = val.trim();
    else {
      const list = parseList(val, ln);
      if (list) cur[key] = list;
    }
  }
}

const tags = JSON.parse(readFileSync(tagPath, "utf8"));
const tagOf = (id) => id.replace(/^([gt])-/, "$1:");

if (units.length < 22 || units.length > 28) {
  fail(`unit count ${units.length} is outside 22 to 28`);
}

// Where each point lands.
const landing = new Map();
for (const [i, u] of units.entries()) {
  const where = `unit ${u.unit} (line ${u.line})`;
  if (u.unit !== i + 1) fail(`${where}: expected unit number ${i + 1}`);
  const expected = u.unit <= 12 ? "A1" : "A2";
  if (u.level !== expected) fail(`${where}: level must be ${expected}, got ${u.level}`);
  if (!u.title) fail(`${where}: missing title`);
  if (!u.grammar || u.grammar.length === 0) fail(`${where}: missing or empty grammar`);
  if (!u.topics || u.topics.length === 0) fail(`${where}: missing or empty topics`);
  for (const g of u.grammar ?? []) {
    const p = seqPoints.get(g);
    if (!p) {
      fail(`${where}: unknown point ${g}`);
      continue;
    }
    if (!landing.has(g)) landing.set(g, []);
    landing.get(g).push(u.unit);
    if (u.unit <= 12 && p.level !== "A1") fail(`${where}: A2 point ${g} in an A1 unit`);
    if (u.unit > 12 && p.level !== "A2") fail(`${where}: A1 point ${g} in an A2 unit`);
    if (!(tagOf(g) in tags)) fail(`${where}: no tag ${tagOf(g)} in tags.json`);
  }
  for (const t of u.topics ?? []) {
    if (!/^t-/.test(t)) fail(`${where}: bad topic id ${t}`);
    else if (!(tagOf(t) in tags)) fail(`${where}: no tag ${tagOf(t)} in tags.json`);
  }
}

for (const id of seqPoints.keys()) {
  const at = landing.get(id);
  if (!at) fail(`point ${id} is in no unit`);
  else if (at.length > 1) fail(`point ${id} is in several units: ${at.join(", ")}`);
}

for (const u of units) {
  for (const g of u.grammar ?? []) {
    const p = seqPoints.get(g);
    if (!p) continue;
    for (const q of p.prereqs) {
      const at = landing.get(q)?.[0];
      if (at !== undefined && at > u.unit) {
        fail(`unit ${u.unit}: ${g} needs ${q}, which is in later unit ${at}`);
      }
    }
  }
}

for (const p of problems) console.error(p);
console.error(`units: ${units.length}, points placed: ${landing.size} of ${seqPoints.size}`);
console.log(String(problems.length));
process.exit(problems.length === 0 ? 0 : 1);
