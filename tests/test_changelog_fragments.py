"""Check the format of the changelog fragments in changelog.d/.

Each spec writes its changelog entries into changelog.d/<n>.md, not into docs/changelog.md
(spec #336, decision Q7). A confidential security fix writes changelog.d/<GHSA-id>.md. The first
line of a fragment states the level of its release (spec #513, decisions C3, C5 and C6). A
release collects the fragments. The format is in changelog.d/README.md. Each assertion message
names the file, the line and what to repair.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
FRAGMENTS = ROOT / "changelog.d"
# The groups of a fragment, in the order of a fragment.
GROUPS = ("Added", "Changed", "Removed", "Fixed")
# The two forms of a name, and the first line. tools/release.py has the same patterns:
# test_the_release_tool_has_the_same_patterns compares them.
NUMBER_NAME = re.compile(r"^\d+\.md$")
ADVISORY_NAME = re.compile(r"^GHSA-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}\.md$")
IMPACT = re.compile(r"^Impact: (major|minor|patch)$")
IMPACT_LINES = '"Impact: major", "Impact: minor" or "Impact: patch"'
# No entry starts with these words (decision C6): the changelog is for the end user.
FOR_DEVELOPERS = re.compile(r"^- For developers:")
BULLET = re.compile(r"^- \S")
# The second line of a long entry, as in docs/changelog.md: two spaces, then text.
CONTINUATION = re.compile(r"^  \S")


def fragment_errors(path: Path) -> list[str]:
    """Return one message for each error of the fragment at path. An empty list: no error."""
    rel = path.relative_to(path.parent.parent).as_posix()
    errors: list[str] = []
    if not (NUMBER_NAME.match(path.name) or ADVISORY_NAME.match(path.name)):
        errors.append(f"{rel}: the name must be <n>.md, for example 336.md, or <GHSA-id>.md, for "
                      f"example GHSA-abcd-2345-wxyz.md. Rename the file.")
    lines = path.read_text(encoding="utf-8").splitlines()
    first = lines[0] if lines else ""
    if not IMPACT.match(first):
        if first.startswith("Impact:"):
            errors.append(f"{rel}:1: \"{first.strip()}\" has an unknown level. Write "
                          f"{IMPACT_LINES}.")
        elif not any(line.startswith("Impact:") for line in lines):
            errors.append(f"{rel}:1: the line \"Impact:\" is missing. Write {IMPACT_LINES} in "
                          f"line 1, then a blank line.")
    elif len(lines) > 1 and lines[1].strip():
        errors.append(f"{rel}:2: a blank line must follow the line \"Impact:\". Add it.")
    seen: list[str] = []
    in_group = False
    after_bullet = False
    entries = 0
    for number, line in enumerate(lines, start=1):
        where = f"{rel}:{number}"
        if number == 1 and IMPACT.match(line):
            continue
        if number == 1 and line.startswith("Impact:"):
            # The unknown level has its error above.
            continue
        if line.startswith("Impact:"):
            errors.append(f"{where}: the line \"Impact:\" is not in line 1. Move it to line 1 "
                          f"and put a blank line after it.")
            continue
        if not line.strip():
            after_bullet = False
            continue
        if line.startswith("#"):
            after_bullet = False
            match = re.fullmatch(r"### (\w+)", line.rstrip())
            group = match.group(1) if match else None
            if group not in GROUPS:
                errors.append(f"{where}: \"{line.strip()}\" is not a group. Use only the headings "
                              f"{', '.join('### ' + g for g in GROUPS)}. No \"## Unreleased\" and "
                              f"no version heading.")
            elif group in seen:
                errors.append(f"{where}: the group \"### {group}\" is there twice. Put all its "
                              f"entries under one heading.")
            elif seen and GROUPS.index(group) < GROUPS.index(seen[-1]):
                errors.append(f"{where}: the group \"### {group}\" must come before "
                              f"\"### {seen[-1]}\". The order is {', '.join(GROUPS)}.")
            if group in GROUPS and group not in seen:
                seen.append(group)
            # A wrong heading has its own error. Its bullets give no second error.
            in_group = True
            continue
        if BULLET.match(line) and in_group:
            after_bullet = True
            entries += 1
            if FOR_DEVELOPERS.match(line):
                errors.append(f"{where}: the entry starts with \"For developers:\". Write what "
                              f"the end user gets. For a change that the end user cannot see, "
                              f"write the fixed entry of changelog.d/README.md.")
            continue
        if CONTINUATION.match(line) and after_bullet:
            continue
        errors.append(f"{where}: \"{line.strip()}\" is not an entry under a group. Write each "
                      f"entry as a bullet line \"- …\" under a heading \"### <group>\".")
    if not errors and entries == 0:
        # tools/release.py stops for such a fragment too.
        errors.append(f"{rel}: the fragment has no entry. Add an entry under a group, or delete "
                      f"the file.")
    return errors


def _fragments() -> list[Path]:
    return sorted(p for p in FRAGMENTS.iterdir() if p.is_file() and p.name != "README.md")


def test_the_folder_has_its_readme() -> None:
    readme = FRAGMENTS / "README.md"
    assert readme.exists(), "changelog.d/README.md is missing. It describes the format of a fragment."
    text = readme.read_text(encoding="utf-8")
    for group in GROUPS:
        assert f"### {group}" in text, f"changelog.d/README.md must name the group \"### {group}\"."


@pytest.mark.parametrize("path", _fragments(), ids=lambda p: p.name)
def test_each_fragment_has_the_format(path: Path) -> None:
    errors = fragment_errors(path)
    assert not errors, "\n".join(errors)


def test_no_rule_writes_into_the_changelog_directly() -> None:
    rules = [ROOT / "AGENTS.md", *sorted((ROOT / ".claude" / "skills").rglob("*.md"))]
    for path in rules:
        text = path.read_text(encoding="utf-8")
        assert not re.search(r"under\s+\"?#*\s*Unreleased", text), (
            f"{path.relative_to(ROOT).as_posix()} tells the writer to add entries under "
            f"\"Unreleased\" in docs/changelog.md. Point to changelog.d/<n>.md instead.")


def test_the_readme_names_the_format_of_spec_513() -> None:
    text = (FRAGMENTS / "README.md").read_text(encoding="utf-8")
    for words in ("<n>.md", "<GHSA-id>.md", "Impact: major", "Impact: minor", "Impact: patch",
                  "Breaking:", "Changes inside the plugin. Nothing that you see is different.",
                  "What the end user can do now."):
        assert words in text, f"changelog.d/README.md must name \"{words}\"."


def test_the_release_tool_has_the_same_patterns() -> None:
    source = (ROOT / "tools" / "release.py").read_text(encoding="utf-8")
    for name, pattern in (("NUMBER_NAME", NUMBER_NAME), ("ADVISORY_NAME", ADVISORY_NAME),
                          ("IMPACT", IMPACT)):
        line = f'{name} = re.compile(r"{pattern.pattern}")'
        assert line in source, (f"tools/release.py must have the line {line}. This test and the "
                                f"release tool must accept the same fragments.")


def _write(tmp_path: Path, name: str, text: str) -> Path:
    folder = tmp_path / "changelog.d"
    folder.mkdir(exist_ok=True)
    path = folder / name
    path.write_text(text, encoding="utf-8")
    return path


@pytest.mark.parametrize("name", ["336.md", "GHSA-abcd-2345-wxyz.md"])
def test_a_correct_fragment_has_no_error(tmp_path: Path, name: str) -> None:
    path = _write(tmp_path, name, "Impact: minor\n\n### Added\n\n- One entry that is long and\n"
                                  "  goes on.\n\n### Fixed\n\n- One fix.\n")
    assert fragment_errors(path) == []


@pytest.mark.parametrize("level", ["major", "minor", "patch"])
def test_each_level_is_correct(tmp_path: Path, level: str) -> None:
    path = _write(tmp_path, "336.md", f"Impact: {level}\n\n### Changed\n\n- Breaking: entry.\n")
    assert fragment_errors(path) == []


@pytest.mark.parametrize(("text", "line", "words"), [
    ("## Unreleased\n\n### Added\n\n- Entry.\n", 1, "is not a group"),
    ("### Added\n\n- Entry.\n\n## 0.4.0 - 2026-12-18\n", 5, "is not a group"),
    ("### Security\n\n- Entry.\n", 1, "is not a group"),
    ("### Added\n\n- Entry.\n\n### Added\n\n- Entry.\n", 5, "twice"),
    ("### Fixed\n\n- Entry.\n\n### Added\n\n- Entry.\n", 5, "must come before"),
    ("### Added\n\nSome text.\n", 3, "is not an entry"),
    ("- Entry before a group.\n\n### Added\n", 1, "is not an entry"),
    ("### Added\n\n  Continuation without an entry.\n", 3, "is not an entry"),
    ("### Added\n\n- Entry.\n\n  Continuation after a blank line.\n", 5, "is not an entry"),
    ("### Changed\n\n- For developers: a refactoring.\n", 3, "starts with \"For developers:\""),
])
def test_an_error_names_the_file_and_the_line(tmp_path: Path, text: str, line: int,
                                               words: str) -> None:
    # Each text follows a correct line "Impact:" and a blank line: 2 lines.
    path = _write(tmp_path, "336.md", "Impact: patch\n\n" + text)
    errors = fragment_errors(path)
    assert len(errors) == 1, errors
    assert errors[0].startswith(f"changelog.d/336.md:{line + 2}: "), errors[0]
    assert words in errors[0], errors[0]


@pytest.mark.parametrize(("text", "line", "words", "repair"), [
    ("### Added\n\n- Entry.\n", 1, "the line \"Impact:\" is missing", "in line 1"),
    ("\n### Added\n\n- Entry.\n", 1, "the line \"Impact:\" is missing", "in line 1"),
    ("Impact: none\n\n### Added\n\n- Entry.\n", 1, "has an unknown level", "Impact: patch"),
    ("Impact: Minor\n\n### Added\n\n- Entry.\n", 1, "has an unknown level", "Impact: patch"),
    ("Impact: minor \n\n### Added\n\n- Entry.\n", 1, "has an unknown level", "Impact: patch"),
    ("Impact:\n\n### Added\n\n- Entry.\n", 1, "has an unknown level", "Impact: patch"),
    ("### Added\n\n- Entry.\n\nImpact: minor\n", 5, "is not in line 1", "Move it to line 1"),
    ("\nImpact: minor\n\n### Added\n\n- Entry.\n", 2, "is not in line 1", "Move it to line 1"),
    ("Impact: minor\n### Added\n\n- Entry.\n", 2, "a blank line must follow", "Add it"),
])
def test_a_wrong_line_impact_names_the_file_the_line_and_the_repair(
        tmp_path: Path, text: str, line: int, words: str, repair: str) -> None:
    path = _write(tmp_path, "336.md", text)
    errors = fragment_errors(path)
    assert len(errors) == 1, errors
    assert errors[0].startswith(f"changelog.d/336.md:{line}: "), errors[0]
    assert words in errors[0], errors[0]
    assert repair in errors[0], errors[0]


@pytest.mark.parametrize("text", ["Impact: patch\n", "Impact: patch\n\n### Added\n"])
def test_a_fragment_without_an_entry_is_an_error(tmp_path: Path, text: str) -> None:
    path = _write(tmp_path, "336.md", text)
    errors = fragment_errors(path)
    assert len(errors) == 1, errors
    assert errors[0].startswith("changelog.d/336.md: the fragment has no entry"), errors[0]
    assert "Add an entry" in errors[0], errors[0]


def test_the_fixed_entry_for_a_change_inside_the_plugin_is_correct(tmp_path: Path) -> None:
    path = _write(tmp_path, "336.md", "Impact: patch\n\n### Changed\n\n- Changes inside the "
                                       "plugin. Nothing that you see is different.\n")
    assert fragment_errors(path) == []


@pytest.mark.parametrize("name", ["spec-336.md", "336.txt", "Unreleased.md", "GHSA-abcd-2345.md",
                                  "GHSA-ABCD-2345-WXYZ.md", "ghsa-abcd-2345-wxyz.md",
                                  "GHSA-abcd-2345-wxyz-1.md", "336-a.md"])
def test_a_wrong_name_is_an_error(tmp_path: Path, name: str) -> None:
    path = _write(tmp_path, name, "Impact: patch\n\n### Added\n\n- Entry.\n")
    errors = fragment_errors(path)
    assert len(errors) == 1 and "the name must be" in errors[0], errors
    assert errors[0].startswith(f"changelog.d/{name}: ") and "Rename the file" in errors[0]
