#!/usr/bin/env node
// Counts research claims without a valid source.
// Usage: node content/pipeline/check-research.mjs [path]
// stdout: one number (claims without a valid source plus broken source lines).
// stderr: offending lines and the total claim count. Exit 1 if the number is not 0.

import { readFileSync } from "node:fs";

const path = process.argv[2] ?? "content/pipeline/research.md";
const lines = readFileSync(path, "utf8").split("\n");

const CLAIM_SECTIONS = new Set(["grammar", "vocabulary areas", "situations"]);

let section = null;
const sources = new Map();
const offenders = [];
let claims = 0;

for (const [i, line] of lines.entries()) {
  const heading = /^##\s+(.+?)\s*$/.exec(line);
  if (heading) {
    section = heading[1].toLowerCase();
    continue;
  }
  if (!/^\s*-\s/.test(line)) continue;

  if (section === "sources") {
    const id = /^\s*-\s+\[(S\d+)\]/.exec(line);
    const located = /https?:\/\/\S+|\bold-units\/\S+/.test(line);
    if (!id || !located) {
      offenders.push(`line ${i + 1}: broken source: ${line.trim()}`);
    } else if (sources.has(id[1])) {
      offenders.push(`line ${i + 1}: duplicate source id ${id[1]}`);
    } else {
      sources.set(id[1], i + 1);
    }
  }
}

for (const [i, line] of lines.entries()) {
  const heading = /^##\s+(.+?)\s*$/.exec(line);
  if (heading) {
    section = heading[1].toLowerCase();
    continue;
  }
  if (!CLAIM_SECTIONS.has(section) || !/^\s*-\s/.test(line)) continue;

  claims += 1;
  const cited = [...line.matchAll(/\[(S\d+)\]/g)].map((m) => m[1]);
  const level = /^\s*-\s+(A1|A2):/.test(line);
  if (cited.length === 0) {
    offenders.push(`line ${i + 1}: no source: ${line.trim()}`);
  } else if (cited.some((id) => !sources.has(id))) {
    offenders.push(`line ${i + 1}: unknown source id: ${line.trim()}`);
  } else if (!level) {
    offenders.push(`line ${i + 1}: missing A1:/A2: prefix: ${line.trim()}`);
  }
}

for (const o of offenders) console.error(o);
console.error(`claims: ${claims}, sources: ${sources.size}`);
console.log(String(offenders.length));
process.exit(offenders.length === 0 ? 0 : 1);
