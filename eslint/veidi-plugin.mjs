// Custom lint rules from docs/standards.md that no published plugin covers.
// Each rule has a planted-violation test in eslint/veidi-plugin.test.ts.

const PLAN_ID = String.raw`(\d{2}|C\d)`;

function childNodes(node) {
  return Object.entries(node)
    .filter(([key]) => key !== "parent")
    .flatMap(([, value]) => (Array.isArray(value) ? value : [value]))
    .filter((value) => value && typeof value.type === "string");
}

// True if any node under root matches. Doesn't descend into nested functions
// when skipFunctions is set (their catch or guard isn't this one's).
function containsNode(root, matches, { skipFunctions = false } = {}) {
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (matches(node)) return true;
    const isNestedFunction = node !== root && node.type.includes("Function");
    if (!(skipFunctions && isNestedFunction)) stack.push(...childNodes(node));
  }
  return false;
}

// "Comments say why": a to-do marker must name the plan that resolves it.
/** @type {import('eslint').Rule.RuleModule} */
const todoNamesPlan = {
  meta: {
    type: "suggestion",
    docs: { description: "To-do markers must name a plan, like TODO(09): …" },
    messages: { missingPlan: "Name the plan that resolves this: TODO(NN): …" },
    schema: [],
  },
  create(context) {
    const marker = /\b(TODO|FIXME|XXX|HACK)\b/;
    const named = new RegExp(String.raw`\b(TODO|FIXME)\(${PLAN_ID}\):`);
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (marker.test(comment.value) && !named.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: "missingPlan" });
          }
        }
      },
    };
  },
};

// "No empty or swallowed catch": rethrow, or log with a reason and handle.
/** @type {import('eslint').Rule.RuleModule} */
const noSwallowedCatch = {
  meta: {
    type: "problem",
    docs: { description: "A catch block must rethrow or call something (log and handle)" },
    messages: { swallowed: "Don't swallow errors: rethrow, or log with a reason and handle it." },
    schema: [],
  },
  create(context) {
    const handles = (n) =>
      n.type === "ThrowStatement" || n.type === "CallExpression" || n.type === "AwaitExpression";
    return {
      CatchClause(node) {
        if (!containsNode(node.body, handles, { skipFunctions: true }))
          context.report({ node, messageId: "swallowed" });
      },
    };
  },
};

// Every src/app/api/**/route.ts handler checks auth, unless allowlisted.
// Under src/app/api/admin/ only the freshness guard counts (R32).
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const GUARDS = new Set(["requireSession", "requireAdmin"]);
const ADMIN_GUARDS = new Set(["requireFreshAdmin"]);
const ADMIN_ROUTES = /(^|\/)src\/app\/api\/admin\//;
const FRESH_ADMIN_CALL = "requireFreshAdmin(req, await requireAdmin(req))";
/** @type {import('eslint').Rule.RuleModule} */
const routeHandlerGuard = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Route handlers call requireSession() or requireAdmin() (admin ones requireFreshAdmin()), or are on the public allowlist",
    },
    messages: {
      unguarded: "{{method}} handler must call {{guards}}, or be added to the public allowlist.",
      adminNotFresh:
        "{{method}} handler under src/app/api/admin must call requireFreshAdmin(req, await requireAdmin(req)); requireAdmin() alone doesn't check how fresh the session is.",
    },
    schema: [
      { type: "object", properties: { public: { type: "array", items: { type: "string" } } } },
    ],
  },
  create(context) {
    const filename = context.filename.replaceAll("\\", "/");
    const allowlist = context.options[0]?.public ?? [];
    if (allowlist.some((path) => filename.endsWith(path))) return {};

    const isAdminRoute = ADMIN_ROUTES.test(filename);
    const guards = isAdminRoute ? FRESH_ADMIN_CALL : "requireSession() or requireAdmin()";
    const calls = (fn, names) =>
      containsNode(
        fn.body,
        (n) =>
          n.type === "CallExpression" && n.callee.type === "Identifier" && names.has(n.callee.name),
      );
    const check = (name, fn, reportNode) => {
      if (!HTTP_METHODS.has(name)) return;
      const hasBody = fn && "body" in fn;
      if (hasBody && calls(fn, isAdminRoute ? ADMIN_GUARDS : GUARDS)) return;
      const messageId =
        isAdminRoute && hasBody && calls(fn, new Set(["requireAdmin"]))
          ? "adminNotFresh"
          : "unguarded";
      context.report({ node: reportNode, messageId, data: { method: name, guards } });
    };
    return {
      "ExportNamedDeclaration > FunctionDeclaration"(node) {
        if (node.id) check(node.id.name, node, node);
      },
      "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator"(node) {
        if (node.id.type === "Identifier") check(node.id.name, node.init, node);
      },
    };
  },
};

// No requests to third-party hosts from pages and components (docs/legal.md, L6).
/** @type {import('eslint').Rule.RuleModule} */
const noThirdPartyFetch = {
  meta: {
    type: "problem",
    docs: { description: "fetch() from the UI only to our own origin" },
    messages: {
      thirdParty: "No third-party requests from the page (L6). Fetch our own /api routes.",
    },
    schema: [],
  },
  create(context) {
    const absolute = /^(https?:)?\/\//i;
    const firstText = (arg) => {
      if (!arg) return null;
      if (arg.type === "Literal" && typeof arg.value === "string") return arg.value;
      if (arg.type === "TemplateLiteral") return arg.quasis[0]?.value.cooked ?? null;
      return null;
    };
    return {
      CallExpression(node) {
        const callee = node.callee;
        const isFetch =
          (callee.type === "Identifier" && callee.name === "fetch") ||
          (callee.type === "MemberExpression" &&
            callee.property.type === "Identifier" &&
            callee.property.name === "fetch");
        const url = isFetch ? firstText(node.arguments[0]) : null;
        if (url !== null && absolute.test(url)) context.report({ node, messageId: "thirdParty" });
      },
    };
  },
};

// Tailwind through design tokens only: no arbitrary colour values.
/** @type {import('eslint').Rule.RuleModule} */
const noArbitraryColors = {
  meta: {
    type: "problem",
    docs: { description: "No arbitrary colour values like text-[#fff] or bg-[rgb(…)]" },
    messages: {
      arbitrary: "Use a design token (text-ink, bg-paper-2, …), not an arbitrary colour: {{match}}",
    },
    schema: [],
  },
  create(context) {
    const pattern =
      /[\w:-]+-\[(#|rgba?\(|hsla?\(|oklch\(|oklab\(|lab\(|lch\(|hwb\(|color:)[^\]]*\]/i;
    const check = (node, text) => {
      const match = pattern.exec(text);
      if (match) context.report({ node, messageId: "arbitrary", data: { match: match[0] } });
    };
    return {
      Literal(node) {
        if (typeof node.value === "string") check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
      JSXText(node) {
        check(node, node.value);
      },
    };
  },
};

// Error at 400 lines; the built-in max-lines warns at 300 (one rule can't do both).
/** @type {import('eslint').Rule.RuleModule} */
const maxFileLines = {
  meta: {
    type: "suggestion",
    docs: { description: "Files over 400 lines are an error" },
    messages: { tooLong: "File has {{lines}} lines (max 400). Split it." },
    schema: [],
  },
  create(context) {
    return {
      Program(node) {
        const lines = context.sourceCode.lines.filter((line) => line.trim() !== "").length;
        if (lines > 400)
          context.report({
            node,
            loc: { line: 1, column: 0 },
            messageId: "tooLong",
            data: { lines },
          });
      },
    };
  },
};

export const veidiPlugin = {
  meta: { name: "eslint-plugin-veidi" },
  rules: {
    "todo-names-plan": todoNamesPlan,
    "no-swallowed-catch": noSwallowedCatch,
    "route-handler-guard": routeHandlerGuard,
    "no-third-party-fetch": noThirdPartyFetch,
    "no-arbitrary-colors": noArbitraryColors,
    "max-file-lines": maxFileLines,
  },
};
