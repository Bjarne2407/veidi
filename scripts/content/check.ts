// pnpm content:check: validate content/ without network or writes.
import { missingClipErrors, planAudio } from "./audio";
import { coverageReport } from "./coverage";
import { countNewIds } from "./ids";
import { reportErrors, verifyContent } from "./verify";

const { units, lock, errors } = verifyContent();

if (errors.length === 0) {
  const fresh = countNewIds(lock, units);
  if (fresh > 0) console.log(`note: ${fresh} new id(s), run content:build to lock`);
  const words = process.argv.includes("--words");
  for (const line of coverageReport(units, words)) console.log(line);
  errors.push(...missingClipErrors(planAudio(units)));
}

if (errors.length > 0) reportErrors(errors);
console.log(`content ok: ${units.length} units`);
