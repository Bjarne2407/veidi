#!/usr/bin/env bash
# Runs the Playwright suite with a per-worktree port, one run at a time on the machine.
# Lock: the directory e2e.lock in the common git directory (the same for every worktree), taken
# with mkdir and holding the wrapper's pid and worktree path. A held lock is waited for (poll
# every E2E_LOCK_POLL seconds, default 2; give up after E2E_LOCK_TIMEOUT seconds, default 2700).
# A lock is held only if its pid is alive and that process is an e2e wrapper (its command, from
# `ps -ww`, contains e2e.sh; -ww because the wrapper runs as `bash <worktree>/scripts/e2e.sh` and
# a long worktree path can put e2e.sh past column 80). A live pid of another process, a reused
# pid after a crash or reboot, is as stale as a dead one, and so is no pid for 10 seconds. A stale
# lock is removed under a second mkdir mutex, e2e.lock.takeover, and the pid and its command are
# read again inside it. The wrapper never signals a process it did not start.
# A takeover directory more than 10 seconds old is a leftover of a killed wrapper (a takeover
# lasts milliseconds): it is removed before the wrapper tries its own mkdir of the mutex.
# A window stays: two wrappers that remove the same leftover at the same instant while a third
# takes the lock could run two suites at once. That needs a killed wrapper's leftover and three
# waiting runs within milliseconds, and it ends in a slow or red run, never in a status for a run
# that did not pass.
# Only the wrapper that made the lock removes it, also when it ends on a signal, and only after
# its Playwright child and the web server under it have ended.
# Port: E2E_PORT is 8800 + (cksum of the worktree's top-level path modulo 400), so 8800 to 9199.
# Build: ci-local.sh leaves .open-next/build-key after a green build. When the tree is clean and
# that key still matches (same commit, NEXT_PUBLIC_COMMIT and env files), E2E_REUSE_BUILD=1 tells
# playwright.config.ts to skip its own build. Otherwise the web server builds as before.
# Usage: e2e.sh [playwright arguments]
set -euo pipefail

common=$(git rev-parse --path-format=absolute --git-common-dir)
top=$(git rev-parse --show-toplevel)
lock=$common/e2e.lock
takeover=$common/e2e.lock.takeover
poll=${E2E_LOCK_POLL:-2}
timeout=${E2E_LOCK_TIMEOUT:-2700}

owned=0 # set only after this wrapper's own mkdir of the lock succeeded
took=0  # set while this wrapper holds the takeover mutex
child=""

# Every process under $1, children before grandchildren.
descendants() {
  local kid
  for kid in $(pgrep -P "$1" 2>/dev/null || true); do
    echo "$kid"
    descendants "$kid"
  done
}

# Ends the child and everything under it. pnpm passes no signal on, and Playwright stops its web
# server (which runs in its own process group) only on SIGINT, so each process gets the signal
# itself. Whatever is left after 10 seconds is killed.
end_child() {
  local tree pid alive
  tree=$(descendants "$child")
  # shellcheck disable=SC2086
  kill -INT $tree 2>/dev/null || true
  kill -TERM "$child" 2>/dev/null || true
  wait "$child" 2>/dev/null || true
  for _ in $(seq 1 50); do
    alive=0
    for pid in $tree; do
      if kill -0 "$pid" 2>/dev/null; then alive=1; fi
    done
    [ "$alive" = 1 ] || return 0
    sleep 0.2
  done
  # shellcheck disable=SC2086
  kill -KILL $tree 2>/dev/null || true
}

# Names the sources of a build: the commit, NEXT_PUBLIC_COMMIT and the env files OpenNext bundles.
# Prints nothing and fails when the tree has uncommitted changes. The same function is in
# scripts/e2e.sh and scripts/ci-local.sh; the two must stay identical (scripts/e2e.test.ts checks).
build_key() {
  [ -z "$(git status --porcelain)" ] || return 1
  local f sum
  sum=$(
    for f in .env* .dev.vars; do
      if [ -f "$f" ]; then cat "$f"; fi
    done | shasum -a 256
  )
  echo "$(git rev-parse HEAD) ${NEXT_PUBLIC_COMMIT:-} ${sum%% *}"
}

cleanup() {
  local rc=$?
  trap - EXIT
  trap '' HUP INT TERM
  if [ -n "$child" ] && kill -0 "$child" 2>/dev/null; then end_child; fi
  if [ "$took" = 1 ]; then rm -rf "$takeover"; fi
  if [ "$owned" = 1 ]; then rm -rf "$lock"; fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

# Seconds since $1 was last modified; fails when it is gone.
# GNU stat first: BSD stat rejects -c, while GNU `stat -f` means something else.
age() {
  local mtime
  mtime=$(stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null) || return 1
  echo $(($(date +%s) - mtime))
}

# Looks at the lock. Returns 0 when it is held (its pid is alive and is an e2e wrapper, or it has
# no pid and is younger than 10 seconds), 1 when it is stale, 2 when it is gone. Gone is not
# stale: removing a lock that is already gone could remove one that another wrapper has just made.
lock_held() {
  local pid="" secs
  [ -d "$lock" ] || return 2
  if [ -f "$lock/pid" ]; then pid=$(cat "$lock/pid" 2>/dev/null || true); fi
  if [ -n "$pid" ]; then
    kill -0 "$pid" 2>/dev/null || return 1
    case $(ps -ww -o command= -p "$pid" 2>/dev/null || true) in
      *e2e.sh*) return 0 ;;
      *) return 1 ;;
    esac
  fi
  secs=$(age "$lock") || return 2
  [ "$secs" -lt 10 ] || return 1
  return 0
}

holder() {
  local pid="unknown" tree="unknown"
  if [ -s "$lock/pid" ]; then pid=$(cat "$lock/pid" 2>/dev/null || echo unknown); fi
  if [ -s "$lock/worktree" ]; then tree=$(cat "$lock/worktree" 2>/dev/null || echo unknown); fi
  printf 'pid %s, worktree %s' "$pid" "$tree"
}

# Waits one poll interval in the background, so a signal ends the wait at once.
nap() {
  sleep "$poll" &
  wait $! || true
}

check_timeout() {
  if [ "$SECONDS" -ge "$timeout" ]; then
    local extra=""
    if [ -d "$takeover" ]; then extra=" and the takeover directory $takeover"; fi
    echo "e2e not run: waited ${timeout}s for the lock held by $(holder) ($lock)$extra." >&2
    exit 1
  fi
}

announced=0
state=0
while :; do
  if mkdir "$lock" 2>/dev/null; then
    owned=1
    printf '%s\n' "$$" >"$lock/pid"
    printf '%s\n' "$top" >"$lock/worktree"
    break
  fi
  state=0
  lock_held || state=$?
  # Gone between the mkdir and the look, or the mkdir can't work at all: try again, not forever.
  if [ "$state" = 2 ]; then
    check_timeout
    nap
    continue
  fi
  if [ "$state" = 0 ]; then
    if [ "$announced" = 0 ]; then
      echo "e2e waiting: the lock is held by $(holder) ($lock)." >&2
      announced=1
    fi
    check_timeout
    nap
    continue
  fi
  # Stale. A leftover takeover directory goes first. Look again under the mutex; whoever loses
  # the mkdir just polls again.
  secs=$(age "$takeover") || secs=0
  if [ "$secs" -gt 10 ]; then rm -rf "$takeover"; fi
  if mkdir "$takeover" 2>/dev/null; then
    took=1
    state=0
    lock_held || state=$?
    if [ "$state" = 1 ]; then rm -rf "$lock"; fi
    rm -rf "$takeover"
    took=0
  else
    check_timeout
    nap
  fi
done

E2E_PORT=$((8800 + $(printf '%s' "$top" | cksum | cut -d' ' -f1) % 400))
export E2E_PORT

# Same default as ci-local.sh, so a reused build and a fresh one carry the same commit value.
NEXT_PUBLIC_COMMIT="${NEXT_PUBLIC_COMMIT:-$(git rev-parse HEAD)}"
export NEXT_PUBLIC_COMMIT
key=$(cd "$top" && build_key) || key=""
if [ -n "$key" ] && [ -f "$top/.open-next/build-key" ] && [ "$key" = "$(cat "$top/.open-next/build-key")" ]; then
  export E2E_REUSE_BUILD=1
  echo "e2e: reusing the build of $(git rev-parse --short HEAD)"
else
  unset E2E_REUSE_BUILD
  echo "e2e: building"
fi

pnpm exec playwright test "$@" &
child=$!
code=0
wait "$child" || code=$?
child=""
exit "$code"
