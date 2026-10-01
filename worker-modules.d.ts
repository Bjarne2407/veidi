// The two files worker.ts imports from OpenNext's build output. They exist only
// after `opennextjs-cloudflare build`, and lint and typecheck also run without
// one: these stand in until the files are there.
declare module "*/.open-next/worker.js" {
  const worker: {
    fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response>;
  };
  // eslint-disable-next-line import-x/no-default-export -- the generated file's own shape
  export default worker;
}

declare module "*/.open-next/cloudflare/init.js" {
  export function runWithCloudflareRequestContext(
    request: Request,
    env: unknown,
    ctx: unknown,
    handler: () => Promise<unknown>,
  ): Promise<unknown>;
}
