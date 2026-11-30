#!/bin/sh
# SessionStart hook: fetch origin, then fast-forward local main and the
# session's branch, so a new session doesn't start from stale files.
# Only fast-forwards. Anything printed here is added to Claude's context.

# Fail rather than wait for a password prompt
export GIT_TERMINAL_PROMPT=0

# The hook's input says which folder the session is working in
cd "$(jq -r .cwd)" || exit 0

git fetch --quiet origin || {
  echo "refresh-main: fetch failed, so main may be stale."
  exit 0
}

# Update local main, wherever it is checked out
main_dir=$(git worktree list --porcelain |
  awk '/^worktree /{d=substr($0,10)} $0=="branch refs/heads/main"{print d}')
if [ -n "$main_dir" ]; then
  git -C "$main_dir" merge --ff-only --quiet origin/main >/dev/null 2>&1 ||
    echo "refresh-main: could not fast-forward local main in $main_dir."
else
  git fetch --quiet . origin/main:main >/dev/null 2>&1 ||
    echo "refresh-main: could not fast-forward local main."
fi

# Update the session's branch too. This leaves a diverged branch alone.
git merge --ff-only --quiet origin/main >/dev/null 2>&1 ||
  echo "refresh-main: this branch was not fast-forwarded to origin/main."

# A record that the hook ran, and where things ended up
echo "refresh-main: ran. HEAD $(git rev-parse --short HEAD)," \
  "main $(git rev-parse --short main)," \
  "origin/main $(git rev-parse --short origin/main)."
