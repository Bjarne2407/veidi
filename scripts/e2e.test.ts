import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const script = path.join(root, "scripts", "e2e.sh");

// A stub pnpm: records what it saw, logs start and end lines to one shared file, and can hold
// until a release file appears, pause for STUB_PAUSE seconds, or exit with STUB_EXIT. With
// STUB_SERVER it leaves a process in its own process group behind, as Playwright's web server is.
const stubSource = `#!/bin/bash
printf '%s\\n' "$@" > "$STUB_DIR/args-$STUB_ID"
printf '%s' "$E2E_PORT" > "$STUB_DIR/port-$STUB_ID"
printf '%s' "$$" > "$STUB_DIR/pid-$STUB_ID"
printf '%s' "\${E2E_REUSE_BUILD:-}" > "$STUB_DIR/reuse-$STUB_ID"
if [ -n "\${STUB_SERVER:-}" ]; then
  perl -e '$SIG{INT} = "DEFAULT"; setpgrp(0, 0); exec "sleep", "60"' &
  printf '%s' "$!" > "$STUB_DIR/server-$STUB_ID"
fi
echo "start $STUB_ID" >> "$STUB_DIR/log"
if [ -d "$STUB_LOCK" ]; then echo "lock-present $STUB_ID" >> "$STUB_DIR/log"; fi
on_term() {
  sleep 0.3
  if [ -d "$STUB_LOCK" ]; then echo "term $STUB_ID lock=yes" >> "$STUB_DIR/log"; else echo "term $STUB_ID lock=no" >> "$STUB_DIR/log"; fi
  exit 9
}
trap on_term TERM
if [ -n "\${STUB_RELEASE:-}" ]; then
  while [ ! -e "$STUB_RELEASE" ]; do sleep 0.05; done
fi
if [ -n "\${STUB_PAUSE:-}" ]; then sleep "$STUB_PAUSE"; fi
echo "end $STUB_ID" >> "$STUB_DIR/log"
exit "\${STUB_EXIT:-0}"
`;

let dir = "";
let repo = "";
let stubDir = "";
let lock = "";
let log = "";
const children: ChildProcess[] = [];

const gitDir = path.dirname(
  spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim(),
);

// Git for the temp repository. The environment is spelled out: inside a commit hook git sets
// GIT_DIR and GIT_INDEX_FILE, and a git that inherits them works on the real repository.
const git = (cwd: string, ...args: string[]) => {
  const identity = ["-c", "commit.gpgsign=false", "-c", "user.name=t", "-c", "user.email=t@t"];
  const r = spawnSync("git", [...identity, ...args], {
    cwd,
    encoding: "utf8",
    env: { NODE_ENV: "test", PATH: `${gitDir}:/usr/bin:/bin`, GIT_CONFIG_GLOBAL: "/dev/null" },
  });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};

const writeStub = (name: string, source: string) => {
  writeFileSync(path.join(stubDir, "bin", name), source, { mode: 0o755 });
};

beforeEach(() => {
  dir = realpathSync(mkdtempSync(path.join(tmpdir(), "e2e-sh-")));
  repo = path.join(dir, "repo");
  mkdirSync(repo);
  git(repo, "init", "-q");
  // A commit for build_key; .open-next and the local env files are ignored as in the real repository.
  writeFileSync(path.join(repo, ".gitignore"), ".open-next\n.env.development.local\n.dev.vars\n");
  git(repo, "add", ".");
  git(repo, "commit", "-q", "-m", "init");
  stubDir = path.join(dir, "stub");
  mkdirSync(path.join(stubDir, "bin"), { recursive: true });
  writeStub("pnpm", stubSource);
  lock = path.join(repo, ".git", "e2e.lock");
  log = path.join(stubDir, "log");
});

afterEach(() => {
  for (const c of children.splice(0)) c.kill("SIGKILL");
  rmSync(dir, { recursive: true, force: true });
});

interface Result {
  code: number | null;
  stderr: string;
}
interface Wrapper {
  child: ChildProcess;
  done: Promise<Result>;
  stderr: () => string;
}

// Runs the wrapper in `cwd` with the stub pnpm in front of PATH; `env` sets the stub's behaviour.
const start = (env: Record<string, string> = {}, cwd = repo, args: string[] = []): Wrapper => {
  const child = spawn("bash", [script, ...args], {
    cwd,
    env: {
      PATH: [path.join(stubDir, "bin"), gitDir, "/usr/bin", "/bin"].join(":"),
      NODE_ENV: "test",
      E2E_LOCK_POLL: "0.1",
      STUB_DIR: stubDir,
      STUB_LOCK: lock,
      STUB_ID: "a",
      ...env,
    },
  });
  children.push(child);
  let stderr = "";
  child.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
  const done = new Promise<Result>((resolve) => {
    child.on("close", (code) => {
      resolve({ code, stderr });
    });
  });
  return { child, done, stderr: () => stderr };
};

const waitFor = async (check: () => boolean, what: string, ms = 15_000) => {
  for (const until = Date.now() + ms; !check();) {
    if (Date.now() > until) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 25));
  }
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const logLines = () =>
  existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : [];
const logged = (line: string) => logLines().includes(line);
const stubFile = (name: string) => path.join(stubDir, name);

const makeLock = (pid?: number, worktree = "/somewhere/else") => {
  mkdirSync(lock);
  if (pid !== undefined) {
    writeFileSync(path.join(lock, "pid"), `${String(pid)}\n`);
    writeFileSync(path.join(lock, "worktree"), `${worktree}\n`);
  }
};

const deadPid = () => spawnSync("true").pid;

const isAlive = (pid: number) => spawnSync("kill", ["-0", String(pid)]).status === 0;

describe("e2e.sh", { timeout: 30_000 }, () => {
  it("holds the lock directory while the stub runs and removes it after, with the stub's exit code", async () => {
    for (const code of [0, 1, 7]) {
      const release = stubFile(`release-${String(code)}`);
      const w = start({
        STUB_RELEASE: release,
        STUB_EXIT: String(code),
        STUB_ID: `c${String(code)}`,
      });
      await waitFor(() => logged(`start c${String(code)}`), "the stub to start");
      expect(logged(`lock-present c${String(code)}`)).toBe(true);
      expect(readFileSync(path.join(lock, "pid"), "utf8").trim()).toBe(String(w.child.pid));
      expect(readFileSync(path.join(lock, "worktree"), "utf8").trim()).toBe(repo);
      writeFileSync(release, "");
      const r = await w.done;
      expect(r.code).toBe(code);
      expect(existsSync(lock)).toBe(false);
    }
  });

  it("ends the stub and the server under it before it removes the lock when the wrapper gets SIGTERM", async () => {
    const w = start({ STUB_RELEASE: stubFile("never"), STUB_SERVER: "1" });
    await waitFor(() => logged("start a"), "the stub to start");
    const stubPid = Number(readFileSync(stubFile("pid-a"), "utf8"));
    const serverPid = Number(readFileSync(stubFile("server-a"), "utf8"));
    w.child.kill("SIGTERM");
    const r = await w.done;
    expect(r.code).toBe(143);
    expect(logged("term a lock=yes")).toBe(true);
    expect(isAlive(stubPid)).toBe(false);
    expect(isAlive(serverPid)).toBe(false);
    expect(existsSync(lock)).toBe(false);
  });

  it("starts a second wrapper's stub only after the first stub ended, and names the holder once", async () => {
    const release = stubFile("release");
    const a = start({ STUB_ID: "a", STUB_RELEASE: release });
    await waitFor(() => logged("start a"), "stub a to start");
    const b = start({ STUB_ID: "b" });
    await waitFor(() => b.stderr().includes("waiting"), "wrapper b to report the holder");
    await sleep(500);
    expect(logged("start b")).toBe(false);
    writeFileSync(release, "");
    expect((await a.done).code).toBe(0);
    expect((await b.done).code).toBe(0);
    expect(logLines().filter((l) => /^(start|end) /.test(l))).toEqual([
      "start a",
      "end a",
      "start b",
      "end b",
    ]);
    const holderLines = b
      .stderr()
      .split("\n")
      .filter((l) => l.includes(`pid ${String(a.child.pid)}`));
    expect(holderLines).toHaveLength(1);
    expect(holderLines[0]).toContain(`worktree ${repo}`);
    expect(existsSync(lock)).toBe(false);
  });

  it("takes over a lock whose pid is dead", async () => {
    makeLock(deadPid());
    const r = await start().done;
    expect(r.code).toBe(0);
    expect(logged("start a")).toBe(true);
    expect(existsSync(lock)).toBe(false);
  });

  it("runs the stubs of several wrappers one after the other on a dead lock", async () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    for (let round = 0; round < 4; round++) {
      rmSync(log, { force: true });
      makeLock(deadPid());
      const all = ids.map((id) => start({ STUB_ID: id, STUB_PAUSE: "0.1" }));
      for (const w of all) expect((await w.done).code).toBe(0);
      const lines = logLines().filter((l) => /^(start|end) /.test(l));
      expect(lines).toHaveLength(ids.length * 2);
      for (let i = 0; i < lines.length; i += 2) {
        expect(lines[i]).toMatch(/^start /);
        expect(lines[i + 1]).toBe(lines[i]?.replace("start", "end"));
      }
      expect(existsSync(lock)).toBe(false);
      expect(existsSync(`${lock}.takeover`)).toBe(false);
    }
  }, 120_000);

  it("counts a fresh lock directory without a pid as held", async () => {
    makeLock();
    const r = await start({ E2E_LOCK_TIMEOUT: "1" }).done;
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain("e2e not run");
    expect(existsSync(log)).toBe(false);
    expect(existsSync(lock)).toBe(true);
  }, 30_000);

  it("takes over a lock without a pid whose modification time is 11 seconds back", async () => {
    makeLock();
    const old = new Date(Date.now() - 11_000);
    utimesSync(lock, old, old);
    const r = await start().done;
    expect(r.code).toBe(0);
    expect(logged("start a")).toBe(true);
    expect(existsSync(lock)).toBe(false);
  });

  it("sets E2E_PORT from the worktree path and passes arguments through unchanged", async () => {
    const sum = Number(spawnSync("cksum", { input: repo, encoding: "utf8" }).stdout.split(" ")[0]);
    const r = await start({}, repo, ["--forbid-only", "-g", "a b"]).done;
    expect(r.code).toBe(0);
    expect(readFileSync(stubFile("port-a"), "utf8")).toBe(String(8800 + (sum % 400)));
    expect(readFileSync(stubFile("args-a"), "utf8").split("\n")).toEqual([
      "exec",
      "playwright",
      "test",
      "--forbid-only",
      "-g",
      "a b",
      "",
    ]);
  });

  describe("build reuse", () => {
    // The build_key function as the script defines it, run in the temp repository.
    const keyFn = (file: string) =>
      /^build_key\(\) \{\n[\s\S]*?\n\}$/m.exec(readFileSync(file, "utf8"))?.[0] ?? "";
    const buildKey = () =>
      spawnSync("bash", ["-c", `${keyFn(script)}\nbuild_key`], {
        cwd: repo,
        encoding: "utf8",
        env: {
          NODE_ENV: "test",
          PATH: `${gitDir}:/usr/bin:/bin`,
          NEXT_PUBLIC_COMMIT: git(repo, "rev-parse", "HEAD"),
        },
      }).stdout.trim();
    const commit = (file = "f") => {
      writeFileSync(path.join(repo, file), String(Math.random()));
      git(repo, "add", "-f", file);
      git(repo, "commit", "-q", "-m", "x");
    };
    const withKey = () => {
      mkdirSync(path.join(repo, ".open-next"));
      writeFileSync(path.join(repo, ".open-next", "build-key"), `${buildKey()}\n`);
    };
    const reuse = async () => {
      expect((await start().done).code).toBe(0);
      return readFileSync(stubFile("reuse-a"), "utf8");
    };

    it("reuses the build when the tree is clean and the build key matches", async () => {
      withKey();
      expect(await reuse()).toBe("1");
    });

    it("builds when a commit made the key stale", async () => {
      withKey();
      commit();
      expect(await reuse()).toBe("");
    });

    // Ignored and never committed: HEAD and the tree stay put, so only the content hash can stale the key.
    it.each([".env.development.local", ".dev.vars"])("builds when %s changed", async (name) => {
      writeFileSync(path.join(repo, name), "A=1\n");
      withKey();
      writeFileSync(path.join(repo, name), "A=2\n");
      expect(await reuse()).toBe("");
    });

    it("builds when the tree is dirty", async () => {
      withKey();
      writeFileSync(path.join(repo, "f"), "changed");
      expect(await reuse()).toBe("");
    });

    it("builds when there is no build key", async () => {
      expect(await reuse()).toBe("");
    });

    it("keeps the same build_key function in ci-local.sh and e2e.sh", () => {
      expect(keyFn(script)).toContain("git status --porcelain");
      expect(keyFn(path.join(root, "scripts", "ci-local.sh"))).toBe(keyFn(script));
    });
  });
});
