"""Check the changelog fragment of a branch, or the content of a release PR.

Usage:
    uv run --project plugin python tools/check_branch.py fragment [--base REF]
    uv run --project plugin python tools/check_branch.py release-pr [--base REF]

tools/check.sh runs both modes in the part python (spec #513, decisions C2, C16 and C18). Each
mode calls git with an argument list, without a shell, and git only reads. No mode changes a file.

The base: --base names the ref of the base branch, by default origin/main. dev/README.md, section
"Checks of a branch", tells the base of each run. Each mode compares with the shared commit of
the base ref and HEAD (git merge-base). So a change that only the base branch has does not count.

The branch: in the CI for a pull request, the head branch of the pull request (GITHUB_HEAD_REF).
In each other run of the CI, the branch of the run (GITHUB_REF_NAME). Outside the CI, the branch
that is checked out.

Each pull request to main gets exactly one of the two modes: from release/* the mode release-pr,
from each other branch the mode fragment (finding #541). The mode fragment always fails for a pull
request from release-work/* to main: the target of such a pull request is release/<version>.

Mode fragment: check that the branch has a changelog fragment exactly when it changes what the
plugin ships. In a pull request to main, the mode does not run for a branch release/*. In each
other run, it does not run on main, on release/* and on release-work/*. A branch
release-work/<version> is the work branch of a release (spec #513, decision C8).

The mode compares the working tree with the shared commit. So it also sees a change that is not
committed, and a new file that git does not ignore. The mode asks only whether changelog.d/
holds a fragment: a fragment that the base already has counts (spec #513, section "The check of
a branch"). It fails in each of these cases:

- The branch changes a file in plugin/mcp/beancount_mcp/webui/. Only a release commits the
  shipped page.
- The branch changes a file in plugin/ or in ui/, and changelog.d/ holds no fragment. Each file
  of changelog.d/ except README.md is a fragment.
- The branch adds a fragment and changes no file in plugin/ and no file in ui/. This case fails
  only in a pull request to main. In each other run, the mode prints a note and goes on. The
  reason: a spec branch has its fragment from its start (changelog.d/README.md), before the
  first ticket that changes a file in plugin/ or ui/ is in it (finding #539).
- changelog.d/ holds a fragment, and tools/release.py --next-version fails. The message of the
  tool follows.

Mode release-pr: check that a release PR changes only what a release may change. The mode runs
only in the CI, for a pull request from release/* to main. It compares the commit HEAD with the
shared commit. It fails in each of these cases:

- plugin/.claude-plugin/plugin.json or plugin/mcp/beancount_mcp/__init__.py differs from the
  base in more than the value of the version. A line ending and the file mode count too.
- The two version files have different versions.
- The version is not higher than the version of the base.
- A file of changelog.d/ is new or changed, or changelog.d/README.md changed. A release only
  deletes fragments.
- docs/changelog.md lost or changed a line, or its file mode changed. A line ending counts too.
- A new line of docs/changelog.md is outside the section of the new version, or that section
  is not directly under "## Unreleased".
- Another changed file is outside plugin/mcp/beancount_mcp/webui/.

When a mode cannot find the base: in the CI (GITHUB_ACTIONS is set), the mode fails. Outside the
CI, it passes and prints the reason. A shallow clone, for example in a cloud session, often has
no shared commit. The command that fetches the base is in dev/README.md, section "Checks of a
branch".

Exit code 0: the check passed, or it did not run and printed the reason. 1: the check failed.
2: usage error (argparse).
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RELEASE_TOOL = Path(__file__).resolve().parent / "release.py"

FRAGMENTS = "changelog.d/"
FRAGMENTS_README = "changelog.d/README.md"
CHANGELOG = "docs/changelog.md"
PLUGIN_JSON = "plugin/.claude-plugin/plugin.json"
INIT_PY = "plugin/mcp/beancount_mcp/__init__.py"
SHIPPED_PAGE = "plugin/mcp/beancount_mcp/webui/"
# A change of a file in one of these folders changes what the plugin ships (spec #513, C2).
SHIPPED = ("plugin/", "ui/")
# Outside a pull request to main, the mode fragment does not run on these branches. A release deletes
# the fragments.
NO_FRAGMENT_CHECK = ("release/", "release-work/")
# The same patterns as tools/release.py: the version line of each version file.
PLUGIN_VERSION = re.compile(r'("version":\s*")([^"]*)(")')
INIT_VERSION = re.compile(r'^(__version__ = ")([^"]*)(")$', re.MULTILINE)
MAX_NAMES = 5


class BaseNotFound(Exception):
    """The check cannot find the base. The text is the reason."""


def _git(root: Path, *args: str) -> subprocess.CompletedProcess[str]:
    """Run git in root with an argument list, without a shell. git takes no optional lock, so it
    writes nothing, also not the index. Raise BaseNotFound when git cannot start."""
    env = {**os.environ, "GIT_OPTIONAL_LOCKS": "0"}
    try:
        return subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True,
                              encoding="utf-8", errors="replace", check=False, env=env)
    except OSError as error:
        raise BaseNotFound(f"git cannot start ({error})") from None


def merge_base(root: Path, base: str) -> str:
    """Return the commit that the base ref and HEAD share. Raise BaseNotFound when root is not in
    a git repository, when the ref is missing, or when the clone has no shared commit."""
    if _git(root, "rev-parse", "--git-dir").returncode != 0:
        raise BaseNotFound(f"{root} is not in a git repository")
    ref = _git(root, "rev-parse", "--verify", "--quiet", "--end-of-options", f"{base}^{{commit}}")
    if ref.returncode != 0 or not ref.stdout.strip():
        raise BaseNotFound(f"the ref {base} is not in this clone")
    found = _git(root, "merge-base", ref.stdout.strip(), "HEAD")
    if found.returncode != 0 or not found.stdout.strip():
        raise BaseNotFound(f"this clone has no shared commit of {base} and HEAD (a shallow clone "
                           f"can be the cause)")
    return found.stdout.strip()


def _name_status(root: Path, *revisions: str) -> dict[str, str]:
    """Return {path: status} of git diff --name-status. A rename counts as a deleted file and an
    added file."""
    diff = _git(root, "diff", "--name-status", "--no-renames", "-z", *revisions, "--")
    if diff.returncode != 0:
        raise BaseNotFound(f"git diff failed ({diff.stderr.strip() or 'no message'})")
    fields = diff.stdout.split("\0")
    return {path: status[:1] for status, path in zip(fields[0::2], fields[1::2])}


def changes_of_working_tree(root: Path, base_commit: str) -> dict[str, str]:
    """Return {path: status} of the working tree against the commit: A (added), M (changed),
    D (deleted). A new file that git does not track and does not ignore counts as added."""
    changes = _name_status(root, base_commit)
    new = _git(root, "ls-files", "--others", "--exclude-standard", "-z")
    if new.returncode != 0:
        raise BaseNotFound(f"git ls-files failed ({new.stderr.strip() or 'no message'})")
    for path in new.stdout.split("\0"):
        if path:
            changes.setdefault(path, "A")
    return changes


def current_branch(root: Path, env: dict[str, str]) -> tuple[str, bool]:
    """Return the name of the branch, and whether the run is a pull request of the CI. The name
    is empty when no branch is checked out."""
    if env.get("GITHUB_ACTIONS"):
        if env.get("GITHUB_EVENT_NAME", "").startswith("pull_request"):
            return env.get("GITHUB_HEAD_REF", ""), True
        return env.get("GITHUB_REF_NAME", ""), False
    try:
        head = _git(root, "symbolic-ref", "--short", "--quiet", "HEAD")
    except BaseNotFound:
        return "", False
    return (head.stdout.strip() if head.returncode == 0 else ""), False


def _is_pull_request_to_main(pull_request: bool, env: dict[str, str]) -> bool:
    return pull_request and env.get("GITHUB_BASE_REF") == "main"


def _names(paths: list[str]) -> str:
    """At most 5 names, then the number of the other files."""
    shown = ", ".join(paths[:MAX_NAMES])
    more = len(paths) - MAX_NAMES
    return shown + (f" and {more} more" if more > 0 else "")


def _no_base(reason: str, env: dict[str, str]) -> int:
    """The result when the base is missing: a failure in the CI, a pass outside the CI."""
    if env.get("GITHUB_ACTIONS"):
        print(f"FAIL: the check cannot find the base: {reason}. In the CI, the job fetches the "
              f"base before the check (.github/workflows/tests.yml).")
        return 1
    print(f"Not checked: the check cannot find the base: {reason}. To run the check, fetch the "
          f"base first (dev/README.md, section \"Checks of a branch\").")
    return 0


def _fail(problems: list[str]) -> int:
    for problem in problems:
        print(f"FAIL: {problem}")
    return 1


def check_fragment(root: Path, base: str, env: dict[str, str]) -> int:
    """The mode fragment. Return the exit code."""
    branch, pull_request = current_branch(root, env)
    to_main = _is_pull_request_to_main(pull_request, env)
    if to_main:
        # The head branch can have each name, also main in a pull request from a fork.
        if branch.startswith("release/"):
            print(f"Not checked: the mode release-pr checks the pull request from {branch}.")
            return 0
        if branch.startswith("release-work/"):
            target = branch.replace("release-work/", "release/", 1)
            return _fail([f"The pull request from {branch} has the target main. Close the pull "
                          f"request and open it into {target} (dev/README.md, section \"Make a "
                          f"release\")."])
    elif branch == "main":
        print("Not checked: the branch is main.")
        return 0
    elif branch.startswith(NO_FRAGMENT_CHECK):
        print(f"Not checked: the branch {branch} is a release branch.")
        return 0
    try:
        changes = changes_of_working_tree(root, merge_base(root, base))
    except BaseNotFound as error:
        return _no_base(str(error), env)

    folder = root / FRAGMENTS
    fragments = sorted(p.name for p in folder.iterdir()
                       if p.is_file() and p.name != "README.md") if folder.is_dir() else []
    shipped = sorted(path for path in changes if path.startswith(SHIPPED))
    page = [path for path in shipped if path.startswith(SHIPPED_PAGE)]
    added = sorted(path for path, status in changes.items()
                   if status == "A" and path.startswith(FRAGMENTS) and path != FRAGMENTS_README)

    problems = []
    if page:
        problems.append(f"The branch changes the shipped page: {_names(page)}. Only a release "
                        f"commits a file in {SHIPPED_PAGE}. Restore each file from the base.")
    if shipped and not fragments:
        problems.append(f"The branch changes what the plugin ships: {_names(shipped)}. "
                        f"{FRAGMENTS} holds no fragment. Add one (format: {FRAGMENTS_README}).")
    if added and not shipped:
        found = (f"The branch adds a fragment ({_names(added)}) and changes no file in plugin/ "
                 f"and no file in ui/ against {base}.")
        if to_main:
            problems.append(f"{found} Such a change has no fragment ({FRAGMENTS_README}). Delete "
                            f"the fragment.")
        else:
            print(f"Note: {found} This is correct for a spec that has no change of such a file "
                  f"yet. In each other case, delete the fragment ({FRAGMENTS_README}). A pull "
                  f"request to main in this state fails in the CI.")
    if fragments:
        tool = subprocess.run([sys.executable, str(RELEASE_TOOL), "--next-version",
                               "--root", str(root)], capture_output=True, text=True,
                              encoding="utf-8", errors="replace", check=False)
        if tool.returncode != 0:
            message = (tool.stderr.strip() or tool.stdout.strip()
                       or f"exit code {tool.returncode}, no message")
            problems.append(f"tools/release.py --next-version stops, so the release of this "
                            f"branch would stop: {message}")
        else:
            print(f"Fragments: {_names(fragments)}. The next version is {tool.stdout.strip()}.")
    if problems:
        return _fail(problems)
    print(f"Passed: branch {branch or '(no branch)'} against {base}. Changed files in plugin/ "
          f"and ui/: {len(shipped)}. Fragments: {len(fragments)}.")
    return 0


def _show(root: Path, commit: str, path: str) -> str | None:
    """Return the text of the file in the commit, or None when the commit does not have it. The
    text keeps each line ending and each byte, so that a comparison sees each change."""
    shown = subprocess.run(["git", "-C", str(root), "show", f"{commit}:{path}"],
                           capture_output=True, check=False)
    return shown.stdout.decode("utf-8", "surrogateescape") if shown.returncode == 0 else None


def _mode_problem(root: Path, base_commit: str, path: str) -> str | None:
    """Return a problem when the file mode differs from the base, for example 755 and 644."""
    modes = [_git(root, "ls-tree", commit, "--", path).stdout.split(" ")[0]
             for commit in (base_commit, "HEAD")]
    if modes[0] == modes[1]:
        return None
    return (f"{path}: the file mode changed from {modes[0]} to {modes[1]}. A release does not "
            f"change it.")


def _version_file(root: Path, base_commit: str, path: str,
                  pattern: re.Pattern[str]) -> tuple[str | None, str | None, str | None]:
    """Compare one version file of HEAD with the base. Return the version of the base, the
    version of HEAD, and a problem or None."""
    old, new = _show(root, base_commit, path), _show(root, "HEAD", path)
    if old is None or new is None:
        return None, None, f"{path}: the file is missing in the base or in the release PR."
    old_match, new_match = pattern.search(old), pattern.search(new)
    if not old_match or not new_match:
        return None, None, f"{path}: the version line is missing."
    same = (pattern.sub(r"\g<1>\g<3>", old, count=1) == pattern.sub(r"\g<1>\g<3>", new, count=1))
    problem = None if same else (f"{path}: the file differs from the base in more than the "
                                 f"value of the version. A release changes only the version.")
    return old_match.group(2), new_match.group(2), problem


def _version_key(version: str) -> tuple[int, ...]:
    """The numbers of a version X.Y.Z, to compare two versions. A text that is not X.Y.Z gives
    an empty tuple, which is lower than each version."""
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        return ()
    return tuple(int(part) for part in version.split("."))


def changelog_problem(old: list[str], new: list[str], version: str) -> str | None:
    """Check the lines of docs/changelog.md of a release PR against the base. Return the problem,
    or None. The rule: the file only gains lines, and each new line is in the section of the new
    version, directly under "## Unreleased"."""
    where = f"{CHANGELOG}:"
    try:
        unreleased = new.index("## Unreleased")
    except ValueError:
        return f"{where} the heading \"## Unreleased\" is missing."
    start = next((i for i in range(unreleased + 1, len(new)) if new[i].strip()), None)
    heading = re.compile(rf"## {re.escape(version)} - \d{{4}}-\d{{2}}-\d{{2}}")
    if start is None or not heading.fullmatch(new[start]):
        return (f"{where} the section \"## {version} - <date>\" is not directly under "
                f"\"## Unreleased\". A release writes the section of the new version there.")
    end = next((i for i in range(start + 1, len(new)) if new[i].startswith("## ")), len(new))

    prefix = 0
    while prefix < min(len(old), len(new)) and old[prefix] == new[prefix]:
        prefix += 1
    suffix = 0
    while (suffix < min(len(old), len(new)) - prefix
           and old[len(old) - 1 - suffix] == new[len(new) - 1 - suffix]):
        suffix += 1
    outside = (f"{where}{min(prefix, len(new) - 1) + 1}: a new line is outside the section "
               f"\"## {version}\". A release only adds the section of the new version, directly "
               f"under \"## Unreleased\".")
    if prefix + suffix < len(old):
        # The new lines are not one block. When each line of the base is still there, in its
        # order, the file only gained lines, in more than one place.
        rest = iter(new)
        if all(line in rest for line in old):
            return outside
        return (f"{where}{prefix + 1}: a line of the base is gone or changed. A release only adds "
                f"the section of the new version.")
    gained = len(new) - len(old)
    if gained == 0:
        return (f"{where} the file has no new line. A release adds the section of the new "
                f"version.")
    # The new lines are one block: new[prefix:prefix + gained].
    if prefix > unreleased and prefix + gained <= end:
        return None
    return outside


def check_release_pr(root: Path, base: str, env: dict[str, str]) -> int:
    """The mode release-pr. Return the exit code."""
    branch, pull_request = current_branch(root, env)
    if not (_is_pull_request_to_main(pull_request, env) and branch.startswith("release/")):
        print("Not checked: the run is not a pull request from release/* to main.")
        return 0
    try:
        base_commit = merge_base(root, base)
        changes = _name_status(root, base_commit, "HEAD")
    except BaseNotFound as error:
        return _no_base(str(error), env)

    problems = []
    old_plugin, new_plugin, problem = _version_file(root, base_commit, PLUGIN_JSON, PLUGIN_VERSION)
    if problem:
        problems.append(problem)
    _, new_init, problem = _version_file(root, base_commit, INIT_PY, INIT_VERSION)
    if problem:
        problems.append(problem)
    version = new_plugin
    if new_plugin is not None and new_init is not None:
        if new_plugin != new_init:
            problems.append(f"{INIT_PY}: the version is {new_init}, but {PLUGIN_JSON} has "
                            f"{new_plugin}. A release writes the same version into both files.")
        elif _version_key(new_plugin) <= _version_key(old_plugin or ""):
            problems.append(f"{PLUGIN_JSON}: the version {new_plugin} is not higher than the "
                            f"version {old_plugin} of the base. A release raises the version.")

    for path, status in sorted(changes.items()):
        if path in (PLUGIN_JSON, INIT_PY, CHANGELOG):
            continue
        if path == FRAGMENTS_README:
            problems.append(f"{path}: the file changed. A release does not change it.")
        elif path.startswith(FRAGMENTS):
            if status != "D":
                problems.append(f"{path}: the file is new or changed. A release only deletes "
                                f"files of {FRAGMENTS}.")
        elif not path.startswith(SHIPPED_PAGE):
            problems.append(f"{path}: a release does not change this file. Beside the two "
                            f"version files, {CHANGELOG} and the fragments, a release changes "
                            f"only files in {SHIPPED_PAGE}.")

    for path in (PLUGIN_JSON, INIT_PY, CHANGELOG):
        problem = _mode_problem(root, base_commit, path) if changes.get(path) in ("M", "T") else None
        if problem:
            problems.append(problem)

    if version is not None:
        old, new = _show(root, base_commit, CHANGELOG), _show(root, "HEAD", CHANGELOG)
        if old is None or new is None:
            problems.append(f"{CHANGELOG}: the file is missing in the base or in the release PR.")
        else:
            problem = changelog_problem(old.split("\n"), new.split("\n"), version)
            if problem:
                problems.append(problem)
    if problems:
        return _fail(problems)
    print(f"Passed: the release PR of {branch} changes only what a release may change "
          f"({len(changes)} files, version {version}).")
    return 0


def main(argv: list[str] | None = None, env: dict[str, str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Check the changelog fragment of a branch, or the content of a release PR.")
    parser.add_argument("mode", choices=("fragment", "release-pr"),
                        help="fragment: the check of a branch. release-pr: the check of a "
                             "pull request from release/* to main")
    parser.add_argument("--base", default="origin/main",
                        help="the ref of the base branch (default: origin/main)")
    parser.add_argument("--root", type=Path, default=ROOT,
                        help="the root of the repository (default: this repository)")
    args = parser.parse_args(argv)
    env = dict(os.environ) if env is None else env
    if args.mode == "fragment":
        return check_fragment(args.root, args.base, env)
    return check_release_pr(args.root, args.base, env)


if __name__ == "__main__":
    sys.exit(main())
