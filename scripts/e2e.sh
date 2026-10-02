#!/usr/bin/env bash
# Runs the Playwright suite with a per-worktree port, one run at a time on the machine.
# Lock: the directory e2e.lock in the common git directory (the same for every worktree), taken
# with mkdir and holding the wrapper's pid and worktree path. A held lock is waited for (poll
# every E2E_LOCK_POLL seconds, default 2; give up after E2E_LOCK_TIMEOUT seconds, default 2700).
# A stale lock (dead pid, or no pid for 10 seconds) is removed under a second mkdir mutex,
# e2e.lock.takeover, and the pid is read again inside it. Only the wrapper that made the lock
# removes it, also when it ends on a signal, and only after its Playwright child and the web
# server under it have ended.
# Port: E2E_PORT is 8800 + (cksum of the worktree's top-level path modulo 400), so 8800 to 9199.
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

# Looks at the lock. Returns 0 when it is held (its pid is alive, or it has no pid and is younger
# than 10 seconds), 1 when it is stale, 2 when it is gone. Gone is not stale: removing a lock
# that is already gone could remove one that another wrapper has just made.
lock_held() {
  local pid="" mtime
  [ -d "$lock" ] || return 2
  if [ -f "$lock/pid" ]; then pid=$(cat "$lock/pid" 2>/dev/null || true); fi
  if [ -n "$pid" ]; then
    kill -0 "$pid" 2>/dev/null || return 1
    return 0
  fi
  # GNU stat first: BSD stat rejects -c, while GNU `stat -f` means something else.
  mtime=$(stat -c %Y "$lock" 2>/dev/null || stat -f %m "$lock" 2>/dev/null) || return 2
  [ $(($(date +%s) - mtime)) -lt 10 ] || return 1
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
    echo "e2e not run: waited ${timeout}s for the lock held by $(holder) ($lock)." >&2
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
  # Stale. Look again under the mutex; whoever loses the mkdir just polls again.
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

pnpm exec playwright test "$@" &
child=$!
code=0
wait "$child" || code=$?
child=""
exit "$code"
