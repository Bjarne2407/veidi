// Interim config on ESLint 10. Plan 00 step 7 replaces it with the full
// rule set from docs/standards.md (boundaries, import-x, unicorn, custom rules).
import eslintReact from "@eslint-react/eslint-plugin";
import nextPlugin from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y-x";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
  ...tseslint.configs.recommended,
  nextPlugin.configs["core-web-vitals"],
  eslintReact.configs["recommended-typescript"],
  reactHooks.configs.flat["recommended-latest"],
  jsxA11y.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
]);
