// pnpm content:check: validate content/ without network or writes.
// --shape and --strings print a report instead (shape.ts); --content <dir> points them elsewhere.
import { missingClipErrors, planAudio } from "./audio";
import { coverageReport } from "./coverage";
import { countNewIds } from "./ids";
import { shapeCommand } from "./shape";
import { reportErrors, verifyContent } from "./verify";

function check(): void {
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
}

function report(): string[] | undefined {
  try {
    return shapeCommand(process.argv.slice(2));
  } catch (error) {
    reportErrors((error instanceof Error ? error.message : String(error)).split("\n"));
  }
}

const lines = report();
if (lines) {
  for (const line of lines) console.log(line);
} else {
  check();
}
