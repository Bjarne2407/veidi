// Lint rules from docs/standards.md. A rule a linter checks beats a rule
// someone has to remember; the rest is caught in review.
import eslintReact from "@eslint-react/eslint-plugin";
import nextPlugin from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import jsxA11y from "eslint-plugin-jsx-a11y-x";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import unicorn from "eslint-plugin-unicorn";
import globals from "globals";
import tseslint from "typescript-eslint";

import { veidiPlugin } from "./eslint/veidi-plugin.mjs";

// Route handlers that don't need a session (the check lives in the handler).
const PUBLIC_ROUTES = ["src/app/api/auth/[...all]/route.ts", "src/app/api/health/route.ts"];

const TESTS = ["**/*.test.ts", "**/*.test.tsx", "src/test/**"];
const CONFIGS = ["*.config.{ts,mjs,js}", "eslint/**", ".claude/hooks/**"];

// D5: who may import whom. Anything not allowed here is an error.
const ELEMENTS = [
  { type: "app-api", pattern: "src/app/api" },
  { type: "app", pattern: "src/app" },
  { type: "contracts", pattern: "src/contracts" },
  { type: "domain", pattern: "src/domain" },
  { type: "server", pattern: "src/server" },
  { type: "client", pattern: "src/client" },
  { type: "components", pattern: "src/components" },
  { type: "lib", pattern: "src/lib" },
  { type: "generated", pattern: "src/generated" },
  { type: "test-support", pattern: "src/test" },
];
const may = (from, to) => ({
  from: { element: { type: from } },
  allow: { to: { element: { types: to } } },
});

export default defineConfig([
  globalIgnores([
    ".claude/worktrees/**",
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    "out/**",
    "build/**",
    "coverage/**",
    "drizzle/**",
    "next-env.d.ts",
    "src/generated/**",
    "**/.venv/**",
  ]),

  // ---------- TypeScript at maximum (D4) ----------
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
      // No `as` casts outside tests and Zod boundaries (`as const` stays allowed).
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    files: ["**/*.{js,mjs}"],
    ...tseslint.configs.disableTypeChecked,
  },

  // ---------- React and Next ----------
  nextPlugin.configs["core-web-vitals"],
  { files: ["**/*.tsx"], ...eslintReact.configs["recommended-type-checked"] },
  reactHooks.configs.flat["recommended-latest"],
  jsxA11y.configs.recommended,

  // ---------- style guide (D8) ----------
  {
    plugins: {
      "import-x": importX,
      "simple-import-sort": simpleImportSort,
      unicorn,
      veidi: veidiPlugin,
    },
    rules: {
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      "import-x/first": "error",
      "import-x/newline-after-import": "error",
      "import-x/no-duplicates": "error",
      "import-x/no-default-export": "error",
      "unicorn/filename-case": [
        "error",
        { case: "kebabCase", ignore: [/^\[.*\]$/, /^\[\[.*\]\]$/, /^__fixtures__$/] },
      ],
      "max-lines": ["warn", { max: 300, skipBlankLines: true, skipComments: true }],
      "veidi/max-file-lines": "error",
      "max-lines-per-function": ["warn", { max: 60, skipBlankLines: true, skipComments: true }],
      complexity: ["warn", 12],
      "no-empty": "error",
      "veidi/no-swallowed-catch": "error",
      "veidi/todo-names-plan": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "TSEnumDeclaration", message: "No enums: use a union or `as const` (D8)." },
        { selector: "ExportAllDeclaration", message: "No barrel files or re-exports (D8)." },
        {
          selector: "ExportNamedDeclaration[source]",
          message: "No barrel files or re-exports (D8).",
        },
        {
          selector: "ExpressionStatement[directive='use server']",
          message:
            "No Server Actions (A7): add a Route Handler under src/app/api with a Zod schema.",
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: "Read env through src/server/env.ts (or src/client/env.ts for NEXT_PUBLIC_*).",
        },
      ],
    },
  },

  // Next requires default exports from route files and configs.
  {
    files: [
      "src/app/**/{page,layout,not-found,error,global-error,loading,template,default,opengraph-image,icon,apple-icon,sitemap,robots,manifest}.tsx",
      "src/app/**/{sitemap,robots,manifest}.ts",
      ...CONFIGS,
    ],
    rules: { "import-x/no-default-export": "off" },
  },

  // Env is read in exactly two places, plus tool configs outside the app.
  {
    files: ["src/server/env.ts", "src/client/env.ts", ...CONFIGS],
    rules: { "no-restricted-properties": "off" },
  },

  // Domain is pure: time and randomness come in as arguments.
  {
    files: ["src/domain/**"],
    ignores: TESTS,
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "TSEnumDeclaration", message: "No enums: use a union or `as const` (D8)." },
        { selector: "ExportAllDeclaration", message: "No barrel files or re-exports (D8)." },
        {
          selector: "ExportNamedDeclaration[source]",
          message: "No barrel files or re-exports (D8).",
        },
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: "No Date.now() in src/domain: pass the time in as an argument.",
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: "No new Date() in src/domain: pass the time in as an argument.",
        },
        {
          selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
          message: "No Math.random() in src/domain: pass a seed in (replay must be deterministic).",
        },
      ],
    },
  },

  // The scheduler library stays behind the srs interface.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/domain/srs.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "ts-fsrs", message: "Only src/domain/srs.ts imports ts-fsrs (plan 01)." },
          ],
          patterns: [
            { group: ["ts-fsrs/*"], message: "Only src/domain/srs.ts imports ts-fsrs (plan 01)." },
          ],
        },
      ],
    },
  },

  // Every API handler checks auth.
  {
    files: ["src/app/api/**/route.ts"],
    rules: { "veidi/route-handler-guard": ["error", { public: PUBLIC_ROUTES }] },
  },

  // No third-party requests and only token colours in the UI.
  {
    files: ["src/components/**/*.{ts,tsx}", "src/app/**/*.tsx"],
    ignores: TESTS,
    rules: {
      "veidi/no-third-party-fetch": "error",
      "veidi/no-arbitrary-colors": "error",
    },
  },

  // Import boundaries (D5).
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "boundaries/elements": ELEMENTS,
      "boundaries/files": [{ category: "test", pattern: TESTS }],
      "import/resolver": { typescript: { alwaysTryTypes: true } },
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          message:
            "{{from.element.types}} may not import {{to.element.types}} (docs/standards.md D5).",
          policies: [
            { allow: { to: { module: { origin: ["external", "core"] } } } },
            may("contracts", ["contracts"]),
            may("domain", ["domain", "contracts"]),
            may("generated", ["contracts"]),
            may("server", ["server", "contracts", "domain", "generated"]),
            may("client", ["client", "domain", "contracts", "generated"]),
            may("lib", ["lib"]),
            may("components", ["components", "lib", "client", "domain", "contracts", "generated"]),
            may("app-api", ["server", "contracts"]),
            may("app", [
              "app",
              "components",
              "client",
              "server",
              "domain",
              "contracts",
              "generated",
              "lib",
            ]),
            may("test-support", ["server", "contracts", "domain", "test-support"]),
            {
              from: { file: { categories: "test" } },
              allow: { to: { element: { types: ["test-support"] } } },
            },
          ],
        },
      ],
    },
  },

  // Tests may cast and use non-null assertions for brevity.
  {
    files: TESTS,
    rules: {
      "@typescript-eslint/consistent-type-assertions": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "max-lines-per-function": "off",
    },
  },

  // e2e tests take `test` from the quiet fixture (plan 52).
  {
    files: ["e2e/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@playwright/test",
              importNames: ["test"],
              message: "Import test from ./fixtures: it keeps the e2e run silent (plan 52).",
            },
          ],
        },
      ],
    },
  },

  prettier,
]);
