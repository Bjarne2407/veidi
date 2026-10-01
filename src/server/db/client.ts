// Database client: node-postgres everywhere (decision A16).
// On Workers a socket belongs to the request that opened it, so a pool shared
// across requests hands the next request a dead connection (plan 20). Inside a
// Worker request `db` is that request's own pool of one connection, closed once
// it goes idle after the response. In Node (next dev, next build, tests) it is
// one shared pool. Nothing connects at import time; pg connects on first query.
// The deployed Worker reaches Neon through Hyperdrive, Cloudflare's pooler: its
// binding gives the request a connection string to use in place of DATABASE_URL.
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";

import * as schema from "@/server/db/schema";
import { env } from "@/server/env";

// The OpenNext Worker entry keeps { env, ctx, cf } of the current request here
// (an AsyncLocalStorage store); getCloudflareContext reads the same global.
const REQUEST_CONTEXT = Symbol.for("__cloudflare-context__");

// Long enough to bridge the gaps between one request's queries, short enough to
// close the connection soon after the response.
const IDLE_MS = 1000;

interface RequestContext {
  ctx: { waitUntil(promise: Promise<unknown>): void };
  env?: unknown;
}

function connect(config: PoolConfig) {
  return drizzle({ client: new Pool({ connectionString: env.DATABASE_URL, ...config }), schema });
}

type Database = ReturnType<typeof connect>;

function isRequestContext(value: unknown): value is RequestContext {
  if (typeof value !== "object" || value === null || !("ctx" in value)) return false;
  const { ctx } = value;
  return typeof ctx === "object" && ctx !== null && "waitUntil" in ctx;
}

function currentRequest(): RequestContext | undefined {
  const store: unknown = Reflect.get(globalThis, REQUEST_CONTEXT);
  return isRequestContext(store) ? store : undefined;
}

// The HYPERDRIVE binding of wrangler.jsonc's production environment. The local
// preview, e2e and tests have none and connect to DATABASE_URL.
function hyperdriveUrl(request: RequestContext): string | undefined {
  const { env: bindings } = request;
  if (typeof bindings !== "object" || bindings === null || !("HYPERDRIVE" in bindings)) return;
  const hyperdrive = bindings.HYPERDRIVE;
  if (typeof hyperdrive !== "object" || hyperdrive === null) return;
  if (!("connectionString" in hyperdrive)) return;
  const { connectionString } = hyperdrive;
  return typeof connectionString === "string" ? connectionString : undefined;
}

// One connection is enough: every transaction (the guest merge in auth/link.ts,
// the account delete, the admin delete and the retention job) runs every query
// on its tx, and Better Auth's pg adapter opens none.
function openForRequest(request: RequestContext): Database {
  const connectionString = hyperdriveUrl(request);
  const requestDb = connect({
    max: 1,
    idleTimeoutMillis: IDLE_MS,
    ...(connectionString === undefined ? {} : { connectionString }),
  });
  const pool = requestDb.$client;
  // An idle connection that fails must not throw from the pool's emitter.
  pool.on("error", (error) => {
    console.error("[db] idle connection failed", error);
  });
  // Keeps the request alive after the response until the connection is closed.
  pool.on("connect", () => {
    request.ctx.waitUntil(
      new Promise<void>((resolve) => {
        pool.on("remove", () => {
          if (pool.totalCount === 0) resolve();
        });
      }),
    );
  });
  return requestDb;
}

const perRequest = new WeakMap<RequestContext, Database>();

function forRequest(request: RequestContext): Database {
  let requestDb = perRequest.get(request);
  if (!requestDb) {
    requestDb = openForRequest(request);
    perRequest.set(request, requestDb);
  }
  return requestDb;
}

const shared = connect({});

// Resolves every property on the current request's database, so callers keep
// one stable `db` (Better Auth's adapter captures it once).
export const db: Database = new Proxy(shared, {
  get(target, property) {
    const request = currentRequest();
    const current = request ? forRequest(request) : target;
    const value: unknown = Reflect.get(current, property, current);
    if (typeof value !== "function") return value;
    const bound: unknown = value.bind(current);
    return bound;
  },
});
