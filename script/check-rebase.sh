#!/bin/sh

# Check a snapshot of a commit in a disposable worktree.
set -u

# Git exports these when invoking hooks; they must not leak into the worktree.
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_PREFIX GIT_COMMON_DIR
unset GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES
export GIT_TERMINAL_PROMPT=0
export SSH_ASKPASS_REQUIRE=never

if [ "${1:-}" = "--post-commit" ]; then
  commit=$(git rev-parse --verify HEAD) || exit 2
  echo "Checking whether the current branch can be rebased onto origin/main."
  if sh "$0" --apply "$commit"; then
    exit 0
  else
    result=$?
  fi
  if [ "$result" -eq 1 ]; then
    message="Rebase conflicts found. See console output."
  else
    message="Automatic rebase skipped or failed. See console output."
  fi
  if command -v osascript >/dev/null 2>&1; then
    osascript -e 'on run argv' \
      -e 'display notification (item 1 of argv) with title "Git rebase check"' \
      -e 'end run' "$message" ||
      echo "Could not display notification." >&2
  fi
  exit "$result"
fi

apply=false
if [ "${1:-}" = "--apply" ]; then
  apply=true
  shift
fi

head=$(git rev-parse --verify "${1:-HEAD}^{commit}") || exit 2
short_head=$(git rev-parse --short "$head") || exit 2

if [ "$apply" = true ]; then
  branch=$(git symbolic-ref --quiet HEAD) || {
    echo "Automatic rebase skipped: HEAD is detached." >&2
    exit 2
  }
  if [ "$branch" = "refs/heads/main" ]; then
    echo "Automatic rebase skipped on main."
    exit 0
  fi
  if [ "$(git rev-parse HEAD)" != "$head" ]; then
    echo "Automatic rebase skipped: the selected commit is not HEAD." >&2
    exit 2
  fi
  for state in rebase-merge rebase-apply MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD sequencer; do
    if [ -e "$(git rev-parse --git-path "$state")" ]; then
      echo "Automatic rebase skipped: another Git operation is in progress." >&2
      exit 2
    fi
  done
  if ! status=$(git status --porcelain --untracked-files=normal); then
    echo "Automatic rebase skipped: could not check the working tree." >&2
    exit 2
  fi
  if [ -n "$status" ]; then
    echo "Automatic rebase skipped: working tree or index has uncommitted changes." >&2
    exit 2
  fi
fi
echo "Checking commit $short_head against origin/main"

if ! git fetch --no-tags origin +refs/heads/main:refs/remotes/origin/main; then
  echo "Rebase check failed: could not fetch origin/main." >&2
  exit 2
fi

main=$(git rev-parse --verify 'refs/remotes/origin/main^{commit}') || exit 2
if git merge-base --is-ancestor "$main" "$head"; then
  echo "Commit $short_head is already up to date with origin/main."
  exit 0
fi
if ! base=$(git merge-base "$head" "$main"); then
  echo "Rebase check failed: no common ancestor with origin/main." >&2
  exit 2
fi

if [ "$apply" = true ]; then
  if ! merges=$(git rev-list --count --merges "$base..$head"); then
    echo "Automatic rebase skipped: could not inspect branch history." >&2
    exit 2
  fi
  if [ "$merges" -ne 0 ]; then
    echo "Automatic rebase skipped: branch contains merge commits." >&2
    exit 2
  fi
fi

tmp=$(mktemp -d "${TMPDIR:-/tmp}/sas-rebase-check.XXXXXXXX") || exit 2
worktree="$tmp/worktree"
log="$tmp/rebase.log"
cleanup() {
  if [ -d "$worktree" ]; then
    git worktree remove --force "$worktree" >&2 || {
      echo "Could not remove temporary worktree: $worktree" >&2
      return 1
    }
  fi
  rm -f "$log"
  rmdir "$tmp"
}
trap cleanup EXIT

if ! git -c core.hooksPath=/dev/null worktree add --quiet --detach "$worktree" "$head"; then
  echo "Rebase check failed: could not create temporary worktree." >&2
  exit 2
fi

if git -C "$worktree" -c core.hooksPath=/dev/null -c commit.gpgSign=false \
  -c rebase.autoStash=false -c rebase.updateRefs=false -c rerere.enabled=false \
  rebase --no-rebase-merges --no-fork-point --onto "$main" "$base" >"$log" 2>&1; then
  if [ "$apply" = true ]; then
    printf '\n%s\n' '========== REBASE CHECK PASSED =========='
    echo "Commit $short_head can be rebased onto origin/main without conflicts."
    printf '%s\n\n' '========================================='
    if [ ! -t 2 ] || ! (exec 3<>/dev/tty) 2>/dev/null; then
      echo "Automatic rebase skipped: no interactive terminal available."
      exit 0
    fi
    printf 'Rebase the current branch onto origin/main now? [y/N] ' >&2
    if ! IFS= read -r answer </dev/tty; then
      echo >&2
      echo "Automatic rebase skipped: no answer received."
      exit 0
    fi
    case "$answer" in
      y|Y|yes|YES|Yes) ;;
      *)
        echo "Automatic rebase skipped; your branch has not been rebased."
        exit 0
        ;;
    esac
    if [ "$(git symbolic-ref --quiet HEAD)" != "$branch" ] || [ "$(git rev-parse HEAD)" != "$head" ]; then
      echo "Automatic rebase skipped: the current branch or commit changed since the check began." >&2
      exit 2
    fi
    if ! status=$(git status --porcelain --untracked-files=normal); then
      echo "Automatic rebase skipped: could not check the working tree." >&2
      exit 2
    fi
    if [ -n "$status" ]; then
      echo "Automatic rebase skipped: working tree or index changed since the check began." >&2
      exit 2
    fi
    if git -c core.hooksPath=/dev/null -c rebase.autoStash=false \
      -c rebase.updateRefs=false -c rerere.enabled=false \
      rebase --no-rebase-merges --no-fork-point --onto "$main" "$base"; then
      printf '\n%s\n' '========== AUTOMATIC REBASE COMPLETE =========='
      echo "Current branch rebased onto origin/main."
      printf '%s\n\n' '==============================================='
      exit 0
    fi
    echo "Automatic rebase failed. Your branch may be mid-rebase; inspect git status." >&2
    echo "If a rebase is in progress, resolve it or run git rebase --abort." >&2
    exit 2
  fi
  printf '\n%s\n' '========== REBASE CHECK PASSED =========='
  echo "Commit $short_head can be rebased onto origin/main without conflicts."
  echo "This was only a check; your branch has not been rebased."
  printf '%s\n\n' '========================================='
  exit 0
fi

if ! conflicts=$(git -C "$worktree" diff --name-only --diff-filter=U); then
  echo "Rebase check failed: could not inspect conflicts." >&2
  cat "$log" >&2
  exit 2
fi
if [ -n "$conflicts" ]; then
  printf '\n%s\n' '========== REBASE CONFLICTS ==========' >&2
  echo "Rebase conflicts for commit $short_head against origin/main:" >&2
  printf '%s\n' "$conflicts" >&2
  echo "Your branch and working tree have not been changed." >&2
  printf '%s\n\n' '======================================' >&2
  exit 1
fi

echo "Rebase check failed for commit $short_head:" >&2
cat "$log" >&2
exit 2
