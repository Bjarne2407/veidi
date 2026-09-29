// Conventional commits (D10). Scopes from docs/standards.md plus the ones the plans use.
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [
      2,
      "always",
      ["domain", "server", "client", "ui", "app", "content", "harness", "test", "admin", "legal"],
    ],
    "body-max-line-length": [0],
  },
};
