"""Prepare a release in the working tree, print the next version, or print the notes of a
released version.

Usage:
    uv run --project plugin python tools/release.py [--date YYYY-MM-DD]
    uv run --project plugin python tools/release.py <version> [--date YYYY-MM-DD]
    uv run --project plugin python tools/release.py --next-version
    uv run --project plugin python tools/release.py --notes <version>

The script works on the working tree. It does not commit, push or tag. The procedure around it is
in dev/README.md, section "Make a release" (spec #513, ADR 0513).

Mode without a version: prepare the release of the next version (spec #513, decisions C1 and C3).
It does these steps:

1. It reads each fragment of changelog.d/ (format: changelog.d/README.md). A fragment has the
   name <n>.md or <GHSA-id>.md. Its first line is "Impact: major", "Impact: minor" or
   "Impact: patch".
2. It takes the highest level of the fragments and raises exactly one number of the current
   version X.Y.Z, one time. From 1.0.0: major raises X, minor raises Y, patch raises Z. Before
   1.0.0: major and minor raise Y, patch raises Z.
3. It writes the section "## <version> - <date>" under an empty "## Unreleased". The groups come
   in the order Added, Changed, Removed, Fixed. In each group, the entries of the fragments with
   a number come first, in rising order of the numbers. The entries of the advisory fragments
   (<GHSA-id>.md) follow, in the order of their names. The line "Impact:" does not go into the
   section.
4. It deletes the fragments. It keeps changelog.d/README.md.
5. It sets the version in plugin/.claude-plugin/plugin.json and in
   plugin/mcp/beancount_mcp/__init__.py (__version__).
6. It prints the section of the new version, for the text of the GitHub release. The printed
   text has absolute links to the docs site; docs/changelog.md keeps the relative links.

Mode <version>: prepare the release of this version. The version must be X.Y.Z and higher than
the current version. The script does not calculate a version. Each check and each other step
is the same. The developer uses this mode for version 1.0.0.

Both modes stop with an error and change no file in each of these cases:

- A file in changelog.d/ has a wrong name.
- A fragment has no line "Impact:" in line 1, the line has an unknown level, or no blank line
  follows it.
- A fragment has no entry, or a line that is not an entry under a group.
- The section "## Unreleased" of docs/changelog.md holds an entry or other text, or the heading
  "## Unreleased" is missing.
- The current version is before 1.0.0, and a fragment with "Impact: major" has no entry that
  starts with "Breaking:".
- changelog.d/ has no fragment.
- The two version files have different versions, or one of them has no version line that the
  script can write.

The two modes that prepare a release also stop when the date of --date is not a valid date
YYYY-MM-DD.

Before they write, both modes check the tag of the current version in the local clone (spec #512,
decision A6). The tag v<current version> must exist. It must point to a commit where plugin.json
has the current version. The script calls git for the check, and git only reads. The script stops
with an error and changes no file in each of these cases:

- The tag is missing or wrong.
- git is not installed.
- The root is not in a git repository.

In a shallow clone, for example in a cloud session, fetch the tags first (dev/README.md, section
"Make a release", step 2.1).

Mode --next-version: run each check of the mode without a version, except the tag check. Print
only the next version. It changes no file and does not call git, so it works in a folder that is
not a git repository.

Mode --notes <version>: print the section "## <version> - <date>" of docs/changelog.md without
its heading line, with absolute links to the docs site. It changes no file. The workflow
.github/workflows/release.yml uses the printed text as the body of the GitHub release (spec #408,
decision Q15). It stops with an error when docs/changelog.md has no section of the version.

Exit code 0: the release is prepared, or the version or the notes are printed. 1: an error, no
file changed. 2: usage error (argparse).
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GROUPS = ("Added", "Changed", "Removed", "Fixed")
VERSION = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")
# The docs site publishes docs/ (docs-site/docusaurus.config.js, url and baseUrl). A page x/y.md is
# at x/y/.
DOCS_SITE = "https://stackread.github.io/beancount-plugin/"
RELATIVE_LINK = re.compile(r"\]\((?![a-z][a-z0-9+.-]*:|#|/)([^)#\s]+)\.md(#[^)\s]*)?\)")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
INIT_VERSION = re.compile(r'^__version__ = "([^"]*)"$', re.MULTILINE)
# The two forms of the name of a fragment: the number of a spec, an issue or a PR, or the ID of a
# security advisory of GitHub (spec #513, decision C5).
NUMBER_NAME = re.compile(r"^\d+\.md$")
ADVISORY_NAME = re.compile(r"^GHSA-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}\.md$")
# The first line of a fragment (spec #513, decision C3). The order of LEVELS is from low to high.
LEVELS = ("patch", "minor", "major")
IMPACT = re.compile(r"^Impact: (major|minor|patch)$")
IMPACT_LINES = '"Impact: major", "Impact: minor" or "Impact: patch"'

CHANGELOG = Path("docs/changelog.md")
FRAGMENTS = Path("changelog.d")
PLUGIN_JSON = Path("plugin/.claude-plugin/plugin.json")
INIT_PY = Path("plugin/mcp/beancount_mcp/__init__.py")


class ReleaseError(Exception):
    """An error that stops the release before it changes a file."""


@dataclass
class Entries:
    """The entries of each group. An entry is a list of lines: the bullet line, then its
    continuation lines."""

    groups: dict[str, list[list[str]]] = field(
        default_factory=lambda: {group: [] for group in GROUPS})

    def add(self, other: Entries) -> None:
        for group in GROUPS:
            self.groups[group].extend(other.groups[group])

    def count(self) -> int:
        return sum(len(entries) for entries in self.groups.values())


@dataclass
class Fragment:
    """One file of changelog.d/: its path, its level and its entries."""

    path: Path
    level: str
    entries: Entries


def parse_groups(lines: list[str], where: str, first: int = 1) -> Entries:
    """Read the groups "### <group>" and their bullet entries. where names the source in an
    error, for example "changelog.d/336.md". first is the number of the first line in the
    source."""
    entries = Entries()
    current: list[list[str]] | None = None
    entry: list[str] | None = None
    for number, line in enumerate(lines, start=first):
        if not line.strip():
            entry = None
            continue
        heading = re.fullmatch(r"### (\w+)\s*", line)
        if heading:
            group = heading.group(1)
            if group not in GROUPS:
                raise ReleaseError(f"{where}:{number}: \"{line.strip()}\" is not a group. Use only "
                                   f"{', '.join('### ' + g for g in GROUPS)}.")
            current = entries.groups[group]
            entry = None
            continue
        if line.startswith("- ") and current is not None:
            entry = [line.rstrip()]
            current.append(entry)
            continue
        if line.startswith("  ") and line.strip() and entry is not None:
            entry.append(line.rstrip())
            continue
        raise ReleaseError(f"{where}:{number}: \"{line.strip()}\" is not an entry under a group. "
                           f"Repair it before the release (format: changelog.d/README.md).")
    return entries


def split_changelog(text: str) -> tuple[list[str], list[str], list[str]]:
    """Split the changelog into the lines before "## Unreleased", the lines of the section
    "Unreleased" without its heading, and the lines from the next section on."""
    lines = text.splitlines()
    try:
        start = lines.index("## Unreleased")
    except ValueError:
        raise ReleaseError(f"{CHANGELOG}: the heading \"## Unreleased\" is missing.") from None
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")),
               len(lines))
    return lines[:start], lines[start + 1:end], lines[end:]


def render_section(version: str, date: str, entries: Entries) -> list[str]:
    """Return the lines of the section of the new version, without a trailing blank line."""
    out = [f"## {version} - {date}"]
    for group in GROUPS:
        if not entries.groups[group]:
            continue
        out += ["", f"### {group}", ""]
        for entry in entries.groups[group]:
            out += entry
    return out


def absolute_links(text: str) -> str:
    """Replace each relative link to a page of docs/ with its address on the docs site. The
    changelog links relative to docs/. The GitHub release needs absolute links."""
    def replace(match: re.Match[str]) -> str:
        page, anchor = match.group(1), match.group(2) or ""
        if page == "README":
            path = ""
        elif page.endswith("/README"):
            path = page[: -len("README")]
        else:
            path = page + "/"
        return f"]({DOCS_SITE}{path}{anchor})"
    return RELATIVE_LINK.sub(replace, text)


def release_notes(root: Path, version: str) -> str:
    """Return the text of the section "## <version> - <date>" of the changelog, without its
    heading line and without blank lines at the start and the end. The links stay relative.
    Raise ReleaseError when the changelog has no section of the version or the section is
    empty."""
    parse_version(version)
    lines = (root / CHANGELOG).read_text(encoding="utf-8").splitlines()
    start = next((i for i, line in enumerate(lines)
                  if line == f"## {version}" or line.startswith(f"## {version} ")), None)
    if start is None:
        raise ReleaseError(f"{CHANGELOG} has no section \"## {version} - <date>\".")
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")),
               len(lines))
    body = "\n".join(lines[start + 1:end]).strip("\n")
    if not body.strip():
        raise ReleaseError(f"The section \"## {version}\" of {CHANGELOG} is empty.")
    return body + "\n"


def _write_all(files: dict[Path, str], delete: list[Path]) -> None:
    """Write each file through a temporary file and os.replace, then delete the fragments. An
    error before the first os.replace changes no file."""
    temporary: dict[Path, Path] = {}
    try:
        for path, text in files.items():
            tmp = path.with_name(path.name + ".release-tmp")
            tmp.write_text(text, encoding="utf-8")
            temporary[path] = tmp
    except OSError:
        for tmp in temporary.values():
            tmp.unlink(missing_ok=True)
        raise
    for path, tmp in temporary.items():
        os.replace(tmp, path)
    for path in delete:
        path.unlink()


def parse_version(text: str) -> tuple[int, int, int]:
    match = VERSION.match(text)
    if not match:
        raise ReleaseError(f"The version \"{text}\" is not X.Y.Z, for example 0.4.0.")
    return int(match.group(1)), int(match.group(2)), int(match.group(3))


def current_versions(root: Path) -> tuple[str, str]:
    plugin = json.loads((root / PLUGIN_JSON).read_text(encoding="utf-8"))["version"]
    match = INIT_VERSION.search((root / INIT_PY).read_text(encoding="utf-8"))
    if not match:
        raise ReleaseError(f"{INIT_PY}: the line __version__ = \"X.Y.Z\" is missing.")
    return plugin, match.group(1)


def _git(root: Path, *args: str) -> subprocess.CompletedProcess[str]:
    """Run git in root with an argument list, without a shell. Return the finished process.
    Raise ReleaseError when git cannot start."""
    try:
        return subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True,
                              encoding="utf-8", errors="replace", check=False)
    except OSError as error:
        raise ReleaseError(f"The tag check cannot start git ({error}). Install git, or put it on "
                           f"the PATH.") from None


def check_tag(root: Path, version: str) -> None:
    """Check that the tag v<version> of the local clone exists and points to a commit where
    plugin.json has this version. version is the current version, already checked as X.Y.Z.
    Raise ReleaseError when git is missing, when root is not in a git repository, or when the
    tag is missing or wrong. The check only reads."""
    tag = f"v{version}"
    inside = _git(root, "rev-parse", "--git-dir")
    if inside.returncode != 0:
        raise ReleaseError(f"The tag check needs a git repository, and {root} is not in one "
                           f"(git: {inside.stderr.strip() or 'no message'}).")
    if _git(root, "rev-parse", "--verify", "--quiet", f"refs/tags/{tag}^{{commit}}").returncode:
        raise ReleaseError(
            f"Fetch the tags first: git fetch origin main --tags --unshallow. A shallow clone, "
            f"for example in a cloud session, has no tags. In a full clone, run the command without --unshallow. "
            f"Then run the release again. If it stops again, the tag {tag} of the current "
            f"version {version} is missing on GitHub. The developer creates it by hand "
            f"(dev/README.md, section \"Make a release\").")
    shown = _git(root, "show", f"refs/tags/{tag}^{{commit}}:./{PLUGIN_JSON.as_posix()}")
    try:
        tagged = json.loads(shown.stdout)["version"] if shown.returncode == 0 else None
    except (ValueError, KeyError, TypeError):
        tagged = None
    if tagged is None:
        raise ReleaseError(f"The tag {tag} points to a commit where {PLUGIN_JSON} has no "
                           f"version, but the current version is {version}. The developer "
                           f"repairs the tag by hand.")
    if tagged != version:
        raise ReleaseError(f"The tag {tag} points to a commit where {PLUGIN_JSON} has the "
                           f"version {tagged}, but the current version is {version}. The "
                           f"developer repairs the tag by hand.")


def read_fragment(path: Path) -> Fragment:
    """Read one fragment. Raise ReleaseError when its name, its line "Impact:" or an entry is
    wrong."""
    rel = (FRAGMENTS / path.name).as_posix()
    if not (NUMBER_NAME.match(path.name) or ADVISORY_NAME.match(path.name)):
        raise ReleaseError(f"{rel}: the name must be <n>.md, for example 336.md, or <GHSA-id>.md, "
                           f"for example GHSA-abcd-2345-wxyz.md. Rename the file, or move it out "
                           f"of {FRAGMENTS}/.")
    lines = path.read_text(encoding="utf-8").splitlines()
    first = lines[0] if lines else ""
    match = IMPACT.match(first)
    if not match:
        if first.startswith("Impact:"):
            raise ReleaseError(f"{rel}:1: \"{first.strip()}\" has an unknown level. Write "
                               f"{IMPACT_LINES} (levels: changelog.d/README.md).")
        other = next((number for number, line in enumerate(lines, start=1)
                      if line.startswith("Impact:")), None)
        if other is not None:
            raise ReleaseError(f"{rel}:{other}: the line \"Impact:\" is not in line 1. Move it "
                               f"to line 1 and put a blank line after it.")
        raise ReleaseError(f"{rel}:1: the line \"Impact:\" is missing. Write {IMPACT_LINES} "
                           f"in line 1, then a blank line (levels: changelog.d/README.md).")
    if len(lines) > 1 and lines[1].strip():
        raise ReleaseError(f"{rel}:2: a blank line must follow the line \"Impact:\". Add it.")
    entries = parse_groups(lines[1:], rel, first=2)
    if entries.count() == 0:
        raise ReleaseError(f"{rel}: the fragment has no entry. Add an entry under a group, or "
                           f"delete the file.")
    return Fragment(path, match.group(1), entries)


def read_fragments(root: Path) -> list[Fragment]:
    """Read each fragment of changelog.d/. The fragments with a number come first, in rising
    order of the numbers. The advisory fragments follow, in the order of their names. Each file
    of the folder except README.md is a fragment. Raise ReleaseError for a wrong fragment and
    when there is no fragment."""
    folder = root / FRAGMENTS
    paths = sorted((p for p in folder.iterdir() if p.is_file() and p.name != "README.md"),
                   key=lambda p: (0, int(p.stem), "") if NUMBER_NAME.match(p.name)
                   else (1, 0, p.name)) if folder.is_dir() else []
    fragments = [read_fragment(path) for path in paths]
    if not fragments:
        raise ReleaseError(f"{FRAGMENTS}/ has no fragment, so there is no entry for a release. "
                           f"Add a fragment (format: changelog.d/README.md).")
    return fragments


def next_version(current: tuple[int, int, int], level: str) -> str:
    """Raise exactly one number of the current version (spec #513, table "Levels"). Before
    1.0.0, a major change raises Y, not X."""
    major, minor, patch = current
    if level == "major" and major > 0:
        return f"{major + 1}.0.0"
    if level in ("major", "minor"):
        return f"{major}.{minor + 1}.0"
    return f"{major}.{minor}.{patch + 1}"


@dataclass
class Plan:
    """The result of the checks that need no tag: what a release would write."""

    current: str
    version: str
    fragments: list[Fragment]
    head: list[str]
    rest: list[str]
    plugin_text: str
    init_text: str


def plan(root: Path, version: str | None) -> Plan:
    """Run each check of a release except the tag check. version is the explicit version, or
    None: then the fragments give the version. The function only reads. Raise ReleaseError on an
    error."""
    explicit = parse_version(version) if version is not None else None
    plugin_version, init_version = current_versions(root)
    if plugin_version != init_version:
        raise ReleaseError(f"The versions differ: {PLUGIN_JSON} has {plugin_version}, {INIT_PY} "
                           f"has {init_version}. Make them equal first.")
    current = parse_version(plugin_version)
    if explicit is not None and explicit <= current:
        raise ReleaseError(f"The version {version} is not higher than the current version "
                           f"{plugin_version}.")

    head, unreleased, rest = split_changelog((root / CHANGELOG).read_text(encoding="utf-8"))
    for offset, line in enumerate(unreleased, start=len(head) + 2):
        if line.strip():
            raise ReleaseError(
                f"{CHANGELOG.as_posix()}:{offset}: the section \"## Unreleased\" holds "
                f"\"{line.strip()}\". Move each entry of the section into a fragment "
                f"{FRAGMENTS}/<n>.md (format: changelog.d/README.md). The section must be empty.")

    fragments = read_fragments(root)
    if current < (1, 0, 0):
        for fragment in fragments:
            if fragment.level != "major":
                continue
            if not any(entry[0].startswith("- Breaking:")
                       for entries in fragment.entries.groups.values() for entry in entries):
                raise ReleaseError(
                    f"{(FRAGMENTS / fragment.path.name).as_posix()}: the fragment has "
                    f"\"Impact: major\" and no entry that starts with \"Breaking:\". Before "
                    f"version 1.0.0, start at least one entry with \"- Breaking:\", or lower "
                    f"the level.")
    if version is None:
        level = max((fragment.level for fragment in fragments), key=LEVELS.index)
        version = next_version(current, level)

    plugin_text, plugin_count = re.subn(r'("version":\s*")[^"]*(")', rf"\g<1>{version}\g<2>",
                                        (root / PLUGIN_JSON).read_text(encoding="utf-8"), count=1)
    init_text, init_count = INIT_VERSION.subn(f'__version__ = "{version}"',
                                              (root / INIT_PY).read_text(encoding="utf-8"))
    if plugin_count != 1 or init_count != 1:
        raise ReleaseError(f"The version line was not found in both version files. Write "
                           f"\"version\": \"X.Y.Z\" in {PLUGIN_JSON} and __version__ = \"X.Y.Z\" "
                           f"in {INIT_PY}, each one time.")
    return Plan(plugin_version, version, fragments, head, rest, plugin_text, init_text)


def prepare(root: Path, version: str | None, date: str) -> str:
    """Prepare the release in root. version is the explicit version, or None: then the fragments
    give the version. Return the section of the new version. Raise ReleaseError and change no
    file on an error."""
    if not DATE.match(date):
        raise ReleaseError(f"The date \"{date}\" is not YYYY-MM-DD.")
    try:
        datetime.date.fromisoformat(date)
    except ValueError:
        raise ReleaseError(f"The date \"{date}\" is not a valid date.") from None

    planned = plan(root, version)
    version = planned.version
    check_tag(root, planned.current)

    entries = Entries()
    for fragment in planned.fragments:
        entries.add(fragment.entries)
    section = render_section(version, date, entries)
    new_changelog = (planned.head + ["## Unreleased", ""] + section
                     + ([""] + planned.rest if planned.rest else []))

    # All checks passed. From here on, the script writes.
    _write_all({root / CHANGELOG: "\n".join(new_changelog) + "\n",
                root / PLUGIN_JSON: planned.plugin_text,
                root / INIT_PY: planned.init_text}, [fragment.path for fragment in planned.fragments])
    return "\n".join(section) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Prepare a release in the working tree, print the next version, or print "
                    "the notes of a version.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("version", nargs="?",
                      help="the new version, X.Y.Z, for example 1.0.0 (default: the version "
                           "that the levels of the fragments give)")
    mode.add_argument("--next-version", action="store_true",
                      help="run each check of the release except the tag check, print only the "
                           "next version; change no file")
    mode.add_argument("--notes", metavar="VERSION",
                      help="print the section of a released version with absolute links; "
                           "change no file")
    parser.add_argument("--date", default=datetime.date.today().isoformat(),
                        help="the date of the release, YYYY-MM-DD (default: today)")
    parser.add_argument("--root", type=Path, default=ROOT,
                        help="the root of the repository (default: this repository)")
    args = parser.parse_args(argv)
    if args.notes is not None:
        try:
            notes = release_notes(args.root, args.notes)
        except ReleaseError as error:
            print(f"release.py: {error} No file changed.", file=sys.stderr)
            return 1
        except OSError as error:
            print(f"release.py: {error}.", file=sys.stderr)
            return 1
        print(absolute_links(notes), end="")
        return 0
    if args.next_version:
        try:
            print(plan(args.root, None).version)
        except ReleaseError as error:
            print(f"release.py: {error} No file changed.", file=sys.stderr)
            return 1
        except OSError as error:
            print(f"release.py: {error}.", file=sys.stderr)
            return 1
        return 0
    try:
        section = prepare(args.root, args.version, args.date)
    except ReleaseError as error:
        print(f"release.py: {error} No file changed.", file=sys.stderr)
        return 1
    except OSError as error:
        print(f"release.py: {error}. Check the files with git status and git diff.",
              file=sys.stderr)
        return 1
    print(absolute_links(section), end="")
    return 0


if __name__ == "__main__":
    sys.exit(main())
