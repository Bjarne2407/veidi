// pnpm content:check: validate content/ without network or writes.
import { unitSchema } from "@/contracts/content";

import { coverageReport } from "./coverage";
import { checkIds, countNewIds, loadLock } from "./ids";
import { loadContent } from "./load";
import { validateContent } from "./validate";

const { units, tags } = loadContent();
const errors = validateContent(units, tags);

if (errors.length === 0) {
  const parsed = units.map((u) => unitSchema.parse(u.data));
  const lock = loadLock();
  errors.push(...checkIds(lock, parsed));
  const fresh = countNewIds(lock, parsed);
  if (fresh > 0) console.log(`note: ${fresh} new id(s), run content:build to lock`);
  const words = process.argv.includes("--words");
  for (const line of coverageReport(parsed, words)) console.log(line);
}

if (errors.length > 0) {
  console.error(`${errors.length} error(s):`);
  for (const line of errors) console.error(`  ${line}`);
  process.exit(1);
}
console.log(`content ok: ${units.length} units`);
