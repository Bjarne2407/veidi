#!/usr/bin/env node
// Checks the YAML block at the end of sequence.md.
// Usage: node content/pipeline/check-sequence.mjs [path]
// stdout: one number (problems found). stderr: the problems and the point count.
// Exit 1 if the number is not 0.
//
// The block is a strict YAML subset, parsed here by hand:
//   topics:
//     - t-some-topic
//   points:
//     - id: g-some-point
//       level: A1
//       prereqs: [g-other, g-another]   (or [])
//       topics: [t-some-topic]
// The order of `points` is the teaching order. Anything else is a problem.

import { readFileSync } from "node:fs";

const path = process.argv[2] ?? "content/pipeline/sequence.md";
const text = readFileSync(path, "utf8");
const problems = [];
const fail = (msg) => problems.push(msg);

const ID = /^g-[a-z0-9]+(-[a-z0-9]+)*$/;
const TOPIC = /^t-[a-z0-9]+(-[a-z0-9]+)*$/;
const KEYS = new Set(["id", "level", "prereqs", "topics"]);

// Find the last ```yaml fence.
const lines = text.split("\n");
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
if (start < 0 || end < 0) {
  console.error("no closed ```yaml block found");
  console.log("1");
  process.exit(1);
}

const parseList = (raw, ln) => {
  const m = /^\[(.*)\]$/.exec(raw.trim());
  if (!m) {
    fail(`line ${ln}: expected a [a, b] list, got: ${raw}`);
    return null;
  }
  const inner = m[1].trim();
  if (inner === "") return [];
  return inner.split(",").map((s) => s.trim());
};

let section = null;
const topics = [];
const points = [];
let cur = null;

for (let i = start + 1; i < end; i++) {
  const ln = i + 1;
  const line = lines[i];
  if (line.trim() === "" || line.trim().startsWith("#")) continue;

  if (line === "topics:" || line === "points:") {
    section = line.slice(0, -1);
    cur = null;
    continue;
  }
  if (section === "topics") {
    const m = /^  - (\S+)$/.exec(line);
    if (!m) fail(`line ${ln}: cannot parse topic line: ${line}`);
    else if (!TOPIC.test(m[1])) fail(`line ${ln}: bad topic id: ${m[1]}`);
    else topics.push(m[1]);
    continue;
  }
  if (section === "points") {
    const start_ = /^  - id: (\S+)$/.exec(line);
    if (start_) {
      cur = { id: start_[1], line: ln };
      points.push(cur);
      continue;
    }
    const kv = /^    (\w+): (.*)$/.exec(line);
    if (!kv || !cur) {
      fail(`line ${ln}: cannot parse: ${line}`);
      continue;
    }
    const [, key, val] = kv;
    if (!KEYS.has(key) || key === "id") {
      fail(`line ${ln}: unknown or repeated key: ${key}`);
    } else if (key in cur) {
      fail(`line ${ln}: duplicate key ${key} in ${cur.id}`);
    } else if (key === "level") {
      cur.level = val.trim();
    } else {
      const list = parseList(val, ln);
      if (list) cur[key] = list;
    }
    continue;
  }
  fail(`line ${ln}: content outside topics/points: ${line}`);
}

if (points.length === 0) fail("no points parsed");

const topicSet = new Set();
for (const t of topics) {
  if (topicSet.has(t)) fail(`duplicate topic id ${t}`);
  topicSet.add(t);
}

const index = new Map();
for (const [i, p] of points.entries()) {
  if (!ID.test(p.id)) fail(`line ${p.line}: bad point id: ${p.id}`);
  if (index.has(p.id)) fail(`line ${p.line}: duplicate point id ${p.id}`);
  else index.set(p.id, i);
}

const usedTopics = new Set();
for (const [i, p] of points.entries()) {
  const where = `${p.id} (line ${p.line})`;
  if (p.level !== "A1" && p.level !== "A2") {
    fail(`${where}: level must be A1 or A2, got ${p.level}`);
  }
  if (!p.prereqs) fail(`${where}: missing prereqs`);
  else {
    const seen = new Set();
    for (const q of p.prereqs) {
      if (seen.has(q)) fail(`${where}: prerequisite ${q} listed twice`);
      seen.add(q);
      if (!index.has(q)) {
        fail(`${where}: unknown prerequisite ${q}`);
        continue;
      }
      if (index.get(q) >= i) fail(`${where}: prerequisite ${q} does not come earlier`);
      if (p.level === "A1" && points[index.get(q)].level === "A2") {
        fail(`${where}: A1 point depends on A2 point ${q}`);
      }
    }
  }
  if (!p.topics || p.topics.length === 0) fail(`${where}: missing or empty topics`);
  else {
    for (const t of p.topics) {
      if (!topicSet.has(t)) fail(`${where}: undeclared topic ${t}`);
      usedTopics.add(t);
    }
  }
}
for (const t of topicSet) {
  if (!usedTopics.has(t)) fail(`topic ${t} is declared but no point carries it`);
}

for (const p of problems) console.error(p);
console.error(`points: ${points.length}, topics: ${topics.length}`);
console.log(String(problems.length));
process.exit(problems.length === 0 ? 0 : 1);
