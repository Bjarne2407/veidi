// Proves the generated file typechecks against the contract (plan step 5 verify).
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import ts from "typescript";
import { afterAll, describe, expect, it } from "vitest";

import { renderContent } from "./emit";
import { twoUnits } from "./emit.fixture";

const ROOT = path.resolve(import.meta.dirname, "../..");
const dir = mkdtempSync(path.join(tmpdir(), "veidi-emit-"));
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

const tags = { "t:greet": "Greetings", "t:food": "Food" };
const notes = { "s:vowels": { right: "Heard it.", wrong: "Listen again." } };

function diagnose(source: string, name: string): string[] {
  const file = path.join(dir, `${name}.ts`);
  writeFileSync(file, source);
  const configPath = path.join(ROOT, "tsconfig.json");
  const raw = ts.readConfigFile(configPath, (p) => ts.sys.readFile(p));
  const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, ROOT);
  const options: ts.CompilerOptions = {
    ...parsed.options,
    incremental: false,
    noEmit: true,
    plugins: undefined,
  };
  const program = ts.createProgram([file], options);
  return ts.getPreEmitDiagnostics(program).map((d) => {
    const msg = ts.flattenDiagnosticMessageText(d.messageText, "\n");
    const where = d.file ? `${d.file.fileName}: ` : "";
    return `${where}${msg}`;
  });
}

describe("renderContent output", () => {
  it("typechecks a two-unit fixture against the Content contract", { timeout: 60_000 }, () => {
    expect(diagnose(renderContent(twoUnits, tags, notes), "ok")).toEqual([]);
  });

  it("fails to typecheck when a unit is missing its goal", { timeout: 60_000 }, () => {
    const broken = structuredClone(twoUnits);
    Reflect.deleteProperty(broken[0]!, "goal");
    expect(diagnose(renderContent(broken, tags, notes), "bad")).not.toEqual([]);
  });
});
