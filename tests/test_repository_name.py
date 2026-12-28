"""Keep the old names of the repository and of the docs site out of the tracked files (spec #512).

The repository is stackread/beancount-plugin, and the docs site is
https://stackread.github.io/beancount-plugin/ (decision A1). Three old names must not come back.
This file builds each old name from two parts, so that it does not hold one itself.

Four places keep an old name (decision A2):

- the ADRs in dev/adr/;
- the released sections of docs/changelog.md;
- the copy of the workflow package in .claude/skills/;
- the shipped page in plugin/mcp/beancount_mcp/webui/.

The login of the commit author alone is not an old name.

Each check is a function that takes paths or text, so that the tests at the end can run it on
made-up files. Each assertion message says what to repair.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = "beancount-plugin"
NEW_REPO = f"stackread/{REPO}"
NEW_SITE = "stackread.github.io"
OLD_OWNER = "b0r1sp"
# Old name -> the name to write.
OLD_NAMES = {
    f"{OLD_OWNER}/{REPO}": NEW_REPO,
    f"stackread-io/{REPO}": NEW_REPO,
    f"{OLD_OWNER}.github.io": NEW_SITE,
}
KEPT_FOLDERS = ("dev/adr/", ".claude/skills/", "plugin/mcp/beancount_mcp/webui/")
CHANGELOG = "docs/changelog.md"
# The heading of a released section of the changelog, for example "## 0.5.1 - 2026-12-28".
RELEASED = re.compile(r"^## \d", re.M)


def tracked_files(root: Path) -> list[str]:
    """The paths of the files that git tracks in root, with forward slashes."""
    out = subprocess.run(["git", "ls-files", "-z"], cwd=root, capture_output=True, check=True)
    return [name for name in out.stdout.decode("utf-8").split("\0") if name]


def checked_text(rel: str, text: str) -> str:
    """The part of a file that must not hold an old name. Empty for a file of decision A2."""
    if rel.startswith(KEPT_FOLDERS):
        return ""
    if rel == CHANGELOG:
        match = RELEASED.search(text)
        return text[:match.start()] if match else text
    return text


def old_name_lines(root: Path, files: list[str]) -> list[str]:
    """One message for each line of files that holds an old name. An empty list: no old name."""
    found: list[str] = []
    for rel in files:
        path = root / rel
        if not path.is_file():
            continue
        text = checked_text(rel, path.read_bytes().decode("utf-8", errors="replace"))
        for number, line in enumerate(text.splitlines(), start=1):
            for old, new in OLD_NAMES.items():
                if old in line:
                    found.append(f"{rel}:{number}: \"{old}\" is an old name. Write \"{new}\".")
    return found


def test_no_tracked_file_holds_an_old_name() -> None:
    files = tracked_files(ROOT)
    assert "README.md" in files, "git ls-files does not list README.md. Run the test in the clone."
    found = old_name_lines(ROOT, files)
    assert not found, "\n".join(found)


def test_this_file_holds_no_old_name_as_one_literal() -> None:
    text = Path(__file__).read_text(encoding="utf-8")
    for old in OLD_NAMES:
        assert old not in text, "tests/test_repository_name.py holds an old name as one literal."


def _write(root: Path, rel: str, text: str) -> str:
    path = root / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return rel


def test_each_old_name_is_found_with_file_and_line(tmp_path: Path) -> None:
    for old, new in OLD_NAMES.items():
        rel = _write(tmp_path, "docs/page.md", f"# Page\n\nSee https://{old}/ for more.\n")
        assert old_name_lines(tmp_path, [rel]) == [
            f"docs/page.md:3: \"{old}\" is an old name. Write \"{new}\"."]


def test_the_new_names_and_the_login_alone_pass(tmp_path: Path) -> None:
    rel = _write(tmp_path, "README.md",
                 f"https://github.com/{NEW_REPO}\nhttps://{NEW_SITE}/{REPO}/\n"
                 f"Commit author: {OLD_OWNER} <{OLD_OWNER}@users.noreply.github.com>\n")
    assert old_name_lines(tmp_path, [rel]) == []


def test_the_files_of_decision_a2_keep_an_old_name(tmp_path: Path) -> None:
    old = next(iter(OLD_NAMES))
    files = [_write(tmp_path, folder + "file.md", f"{old}\n") for folder in KEPT_FOLDERS]
    assert old_name_lines(tmp_path, files) == []


def test_only_the_released_sections_of_the_changelog_keep_an_old_name(tmp_path: Path) -> None:
    old = next(iter(OLD_NAMES))
    released = f"# Changelog\n\n## Unreleased\n\n## 0.4.0 - 2026-12-19\n\n- {old}\n"
    assert old_name_lines(tmp_path, [_write(tmp_path, CHANGELOG, released)]) == []
    unreleased = f"# Changelog\n\n## Unreleased\n\n- {old}\n\n## 0.4.0 - 2026-12-19\n"
    found = old_name_lines(tmp_path, [_write(tmp_path, CHANGELOG, unreleased)])
    assert len(found) == 1 and found[0].startswith("docs/changelog.md:5: "), found


def test_a_changelog_fragment_is_checked(tmp_path: Path) -> None:
    old = next(iter(OLD_NAMES))
    rel = _write(tmp_path, "changelog.d/512.md", f"### Fixed\n\n- No more {old}.\n")
    assert len(old_name_lines(tmp_path, [rel])) == 1
