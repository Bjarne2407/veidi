import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import {
  copyFileSync,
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
const realScript = path.join(root, "scripts", "e2e.sh");

// A stub pnpm: records what it saw, logs start and end lines to one shared file, and can hold
// until a release file appears.
const stubSource = `#!/bin/bash
echo "start $STUB_ID" >> "$STUB_DIR/log"
if [ -d "$STUB_LOCK" ]; then echo "lock-present $STUB_ID" >> "$STUB_DIR/log"; fi
if [ -n "\${STUB_RELEASE:-}" ]; then
  while [ ! -e "$STUB_RELEASE" ]; do sleep 0.05; done
fi
echo "end $STUB_ID" >> "$STUB_DIR/log"
`;

// A stub stat that pauses the first successful call until a release file appears, then answers
// with what the real stat said before the pause. It freezes a wrapper between "the lock looks
// stale" and "I take the mutex".
const slowStatSource = `#!/bin/bash
out=$(/usr/bin/stat "$@") && rc=0 || rc=$?
if [ "$rc" = 0 ] && mkdir "$STUB_DIR/stat-paused" 2>/dev/null; then
  touch "$STUB_DIR/stat-waiting"
  while [ ! -e "$STUB_DIR/stat-release" ]; do sleep 0.05; done
fi
printf '%s\\n' "$out"
exit "$rc"
`;

// Stands in for a live e2e wrapper: a process whose command line contains e2e.sh and that only
// sleeps. Its sleeps are short, so one left behind when the test kills it ends by itself.
const holderSource = `#!/bin/bash
while :; do sleep 0.2; done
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

const initRepo = (where: string) => {
  mkdirSync(where, { recursive: true });
  git(where, "init", "-q");
  // e2e.sh reads HEAD for its build key.
  git(where, "commit", "-q", "--allow-empty", "-m", "init");
};

beforeEach(() => {
  dir = realpathSync(mkdtempSync(path.join(tmpdir(), "e2e-lock-")));
  repo = path.join(dir, "repo");
  initRepo(repo);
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

// Runs the wrapper script in `cwd` with the stub pnpm in front of PATH; `env` sets the stub's behaviour.
const start = (env: Record<string, string> = {}, cwd = repo, script = realScript): Wrapper => {
  const child = spawn("bash", [script], {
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

// A process that is no wrapper's child and that the test ends, in afterEach if not before.
const spawnPlain = (command: string, args: string[]) => {
  const child = spawn(command, args, { stdio: "ignore" });
  children.push(child);
  return child;
};

// A live process whose command line contains e2e.sh, standing in for a wrapper that holds the lock.
const standInHolder = () => {
  const file = path.join(stubDir, "e2e.sh");
  writeFileSync(file, holderSource, { mode: 0o755 });
  return spawnPlain("bash", [file]);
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

const secondsAgo = (seconds: number) => new Date(Date.now() - seconds * 1000);

describe("e2e.sh lock", { timeout: 30_000 }, () => {
  it("takes over a lock whose pid is alive but is not an e2e wrapper", async () => {
    const plain = spawnPlain("sleep", ["60"]);
    const pid = plain.pid ?? 0;
    makeLock(pid, "/holder/worktree");
    const r = await start({ E2E_LOCK_TIMEOUT: "3" }).done;
    expect(r.code).toBe(0);
    expect(logged("start a")).toBe(true);
    expect(existsSync(lock)).toBe(false);
    expect(isAlive(pid)).toBe(true);
    plain.kill("SIGKILL");
  });

  it("waits for a lock whose pid is a live e2e wrapper", async () => {
    const holder = standInHolder();
    makeLock(holder.pid, "/holder/worktree");
    const r = await start({ E2E_LOCK_TIMEOUT: "2" }).done;
    expect(r.code).not.toBe(0);
    expect(existsSync(log)).toBe(false);
    expect(readFileSync(path.join(lock, "pid"), "utf8")).toBe(`${String(holder.pid)}\n`);
  });

  it("removes a takeover directory that is 11 seconds old and then takes over a dead lock", async () => {
    makeLock(deadPid());
    mkdirSync(`${lock}.takeover`);
    utimesSync(`${lock}.takeover`, secondsAgo(11), secondsAgo(11));
    const r = await start({ E2E_LOCK_TIMEOUT: "3" }).done;
    expect(r.code).toBe(0);
    expect(logged("start a")).toBe(true);
    expect(existsSync(lock)).toBe(false);
    expect(existsSync(`${lock}.takeover`)).toBe(false);
  });

  it("leaves a fresh takeover directory alone", async () => {
    makeLock(deadPid());
    mkdirSync(`${lock}.takeover`);
    const r = await start({ E2E_LOCK_TIMEOUT: "2" }).done;
    expect(r.code).not.toBe(0);
    expect(existsSync(log)).toBe(false);
    expect(existsSync(`${lock}.takeover`)).toBe(true);
    expect(r.stderr).toContain(`${lock}.takeover`);
  });

  it("sees a live wrapper under a long path as held", async () => {
    const longRepo = path.join(dir, "a-long-directory-name".repeat(5), "repo");
    initRepo(longRepo);
    const longScript = path.join(longRepo, "scripts", "e2e.sh");
    mkdirSync(path.dirname(longScript));
    copyFileSync(realScript, longScript);
    expect(longScript.length).toBeGreaterThan(100);
    lock = path.join(longRepo, ".git", "e2e.lock");
    const release = stubFile("release");
    const a = start({ STUB_ID: "a", STUB_RELEASE: release }, longRepo, longScript);
    await waitFor(() => logged("start a"), "stub a to start");
    const b = start({ STUB_ID: "b" }, longRepo, longScript);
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
  });

  it("leaves a lock alone that a third wrapper took while it looked at a stale one", async () => {
    makeLock();
    const old = secondsAgo(11);
    utimesSync(lock, old, old);
    writeStub("stat", slowStatSource);
    const holder = standInHolder();
    const holderPid = holder.pid ?? 0;
    const w = start();
    await waitFor(() => existsSync(stubFile("stat-waiting")), "the wrapper to read the old lock");
    // Another wrapper removes the stale lock and takes it with a live pid.
    rmSync(lock, { recursive: true });
    makeLock(holderPid, "/holder/worktree");
    writeFileSync(stubFile("stat-release"), "");
    await waitFor(() => w.stderr().includes("waiting"), "the wrapper to see the new holder");
    expect(readFileSync(path.join(lock, "pid"), "utf8")).toBe(`${String(holderPid)}\n`);
    expect(existsSync(log)).toBe(false);
    w.child.kill("SIGTERM");
    await w.done;
    expect(readFileSync(path.join(lock, "pid"), "utf8")).toBe(`${String(holderPid)}\n`);
  }, 30_000);

  it("gives up on a live holder, names it and the lock directory, and leaves its lock alone", async () => {
    const holder = standInHolder();
    const holderPid = holder.pid ?? 0;
    makeLock(holderPid, "/holder/worktree");
    const r = await start({ E2E_LOCK_TIMEOUT: "2" }).done;
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain("e2e not run");
    expect(r.stderr).toContain(`pid ${String(holderPid)}`);
    expect(r.stderr).toContain("/holder/worktree");
    expect(r.stderr).toContain(lock);
    expect(existsSync(log)).toBe(false);
    expect(readFileSync(path.join(lock, "pid"), "utf8")).toBe(`${String(holderPid)}\n`);
  }, 30_000);

  it("leaves the holder's lock untouched when a waiting wrapper gets SIGTERM", async () => {
    const holder = standInHolder();
    const holderPid = holder.pid ?? 0;
    makeLock(holderPid, "/holder/worktree");
    const w = start();
    await waitFor(() => w.stderr().includes("waiting"), "the wrapper to wait");
    w.child.kill("SIGTERM");
    const r = await w.done;
    expect(r.code).not.toBe(0);
    expect(existsSync(log)).toBe(false);
    expect(readFileSync(path.join(lock, "pid"), "utf8")).toBe(`${String(holderPid)}\n`);
    expect(readFileSync(path.join(lock, "worktree"), "utf8")).toBe("/holder/worktree\n");
  });

  it("uses the lock of the common git directory from a linked worktree", async () => {
    git(repo, "commit", "-q", "--allow-empty", "-m", "x");
    const linked = path.join(dir, "linked");
    git(repo, "worktree", "add", "-q", linked);
    makeLock(standInHolder().pid, "/holder/worktree");
    const r = await start({ E2E_LOCK_TIMEOUT: "1" }, linked).done;
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain(lock);
    expect(existsSync(log)).toBe(false);
  }, 30_000);
});
