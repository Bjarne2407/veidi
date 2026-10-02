import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { veidiPlugin } from "./veidi-plugin.mjs";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});
const { rules } = veidiPlugin;

tester.run("todo-names-plan", rules["todo-names-plan"], {
  valid: ["// TODO(09): port the capacity floor", "// TODO(C4): unit 3 audio", "// explains why"],
  invalid: [
    { code: "// TODO: later", errors: [{ messageId: "missingPlan" }] },
    { code: "/* FIXME broken */", errors: [{ messageId: "missingPlan" }] },
    { code: "// TODO(9): one digit", errors: [{ messageId: "missingPlan" }] },
  ],
});

tester.run("no-swallowed-catch", rules["no-swallowed-catch"], {
  valid: [
    "try { f(); } catch (error) { throw error; }",
    "try { f(); } catch (error) { console.warn('queue read failed, starting empty', error); reset(); }",
    "try { f(); } catch { return fallback(); }",
  ],
  invalid: [
    { code: "try { f(); } catch {}", errors: [{ messageId: "swallowed" }] },
    { code: "try { f(); } catch (e) { ok = false; }", errors: [{ messageId: "swallowed" }] },
    {
      code: "try { f(); } catch (e) { const later = () => { throw e; }; }",
      errors: [{ messageId: "swallowed" }],
    },
  ],
});

const routeFile = "/repo/src/app/api/events/route.ts";
const adminRouteFile = "/repo/src/app/api/admin/users/[id]/route.ts";
tester.run("route-handler-guard", rules["route-handler-guard"], {
  valid: [
    {
      filename: routeFile,
      code: "export async function GET() { const user = await requireSession(); return json(user); }",
    },
    {
      filename: adminRouteFile,
      code: "export async function GET(req) { const user = await requireFreshAdmin(req, await requireAdmin(req)); return json(user); }",
    },
    {
      filename: routeFile,
      code: "export const POST = async () => { await requireAdmin(); return ok(); };",
    },
    { filename: routeFile, code: "export const dynamic = 'force-dynamic';" },
    {
      filename: "/repo/src/app/api/health/route.ts",
      options: [{ public: ["src/app/api/health/route.ts"] }],
      code: "export function GET() { return ok(); }",
    },
  ],
  invalid: [
    {
      filename: routeFile,
      code: "export async function POST() { return ok(); }",
      errors: [{ messageId: "unguarded" }],
    },
    {
      filename: routeFile,
      code: "export const DELETE = async () => ok();",
      errors: [{ messageId: "unguarded" }],
    },
    {
      filename: routeFile,
      code: "export const GET = handler;",
      errors: [{ messageId: "unguarded" }],
    },
    {
      filename: adminRouteFile,
      code: "export async function PATCH(req) { const user = await requireAdmin(req); return json(user); }",
      errors: [{ messageId: "adminNotFresh" }],
    },
    {
      filename: adminRouteFile,
      code: "export async function GET(req) { const user = await requireSession(req); return json(user); }",
      errors: [{ messageId: "unguarded" }],
    },
    {
      filename: adminRouteFile,
      code: "export async function DELETE() { return ok(); }",
      errors: [{ messageId: "unguarded" }],
    },
  ],
});

tester.run("no-third-party-fetch", rules["no-third-party-fetch"], {
  valid: ["fetch('/api/events')", "fetch(`/api/events?since=${at}`)", "fetch(url)"],
  invalid: [
    { code: "fetch('https://fonts.googleapis.com/css')", errors: [{ messageId: "thirdParty" }] },
    { code: "window.fetch(`//cdn.example.com/x.js`)", errors: [{ messageId: "thirdParty" }] },
  ],
});

tester.run("no-arbitrary-colors", rules["no-arbitrary-colors"], {
  valid: [
    "const c = 'text-ink bg-paper-2 w-[560px]';",
    "const el = <div className='rounded-[14px] text-brand' />;",
    "const c = cn('p-4', isOn && 'bg-brand');",
  ],
  invalid: [
    {
      code: "const el = <div className='text-[#1C2B4A]' />;",
      errors: [{ messageId: "arbitrary" }],
    },
    { code: "const c = `bg-[rgb(1,2,3)] ${x}`;", errors: [{ messageId: "arbitrary" }] },
    { code: "const c = 'hover:border-[color:var(--x)]';", errors: [{ messageId: "arbitrary" }] },
  ],
});

tester.run("max-file-lines", rules["max-file-lines"], {
  valid: [Array.from({ length: 400 }, (_, i) => `const a${i} = ${i};`).join("\n")],
  invalid: [
    {
      code: Array.from({ length: 401 }, (_, i) => `const a${i} = ${i};`).join("\n"),
      errors: [{ messageId: "tooLong" }],
    },
  ],
});
