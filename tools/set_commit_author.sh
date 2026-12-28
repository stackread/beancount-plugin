#!/usr/bin/env bash
# Set the commit author of this repository in a cloud session (ticket #520, spec #512,
# decision A7).
#
# The container of a cloud session has its own author and `commit.gpgsign true` in the global
# git config. This script writes three values into the local git config of the repository:
#
#   user.name, user.email   the key "Commit author" of .claude/workflow/config.md
#   commit.gpgsign          false
#
# Usage:
#   bash tools/set_commit_author.sh
#
# Rules:
#   - It changes the config only when the environment variable CLAUDE_CODE_REMOTE is "true".
#     On the computer of the developer it changes nothing.
#   - When it cannot read the commit author, it sets nothing and prints the reason.
#   - It always ends with exit code 0. It prints one line.
#   - A SessionStart hook of .claude/settings.json runs it. A failure must not stop the start
#     of a session.
#   - It is idempotent and makes no network call.
set -u

say() {
  printf 'set_commit_author: %s\n' "$1"
}

main() {
  local root config line name email pattern

  if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
    say 'no change: this is not a cloud session (CLAUDE_CODE_REMOTE is not "true").'
    return
  fi

  if ! root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." 2>/dev/null && pwd); then
    say "no change: cannot find the root of the repository."
    return
  fi
  config="$root/.claude/workflow/config.md"
  if [ ! -r "$config" ]; then
    say "no change: cannot read .claude/workflow/config.md."
    return
  fi

  # The line of the config: - Commit author: `<name> <<address>>`
  line=$(grep -m 1 -E '^- Commit author: ' "$config" 2>/dev/null)
  pattern='^- Commit author: `([^`<>]*[^`<> ]) <([^`<> ]+@[^`<> ]+)>`$'
  if [[ ! "$line" =~ $pattern ]]; then
    say 'no change: .claude/workflow/config.md has no key "Commit author" with a name and an address.'
    return
  fi
  name="${BASH_REMATCH[1]}"
  email="${BASH_REMATCH[2]}"

  if ! git -C "$root" rev-parse --git-dir >/dev/null 2>&1; then
    say "no change: $root is not a git repository."
    return
  fi

  if git -C "$root" config --local user.name "$name" \
    && git -C "$root" config --local user.email "$email" \
    && git -C "$root" config --local commit.gpgsign false; then
    say "the commit author is $name <$email>, and the commits are not signed (local git config)."
  else
    say "git config failed. Check the commit author before the first commit."
  fi
}

main
exit 0
