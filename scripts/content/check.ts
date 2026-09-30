// pnpm content:check: validate content/ without network or writes.
import { loadContent } from "./load";
import { validateContent } from "./validate";

const { units, tags } = loadContent();
const errors = validateContent(units, tags);

if (errors.length > 0) {
  console.error(`${errors.length} error(s):`);
  for (const line of errors) console.error(`  ${line}`);
  process.exit(1);
}
console.log(`content ok: ${units.length} units`);
