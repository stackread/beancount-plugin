"""Tests of tools/check_branch.py on made-up git repositories (spec #513, ticket #536).

The script has two modes. The mode fragment checks that a branch has a changelog fragment exactly
when it changes a file in plugin/ or ui/. The mode release-pr checks that a release PR changes
only what a release may change. Each test makes a git repository in a temporary folder, with the
branch main as the base. The environment of the CI is a dict that the test passes, so a run of
these tests in the CI does not change a result.
"""

from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

_ROOT = Path(__file__).resolve().parents[1]


def _load(name: str):
    spec = importlib.util.spec_from_file_location(name, _ROOT / "tools" / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


check_branch = _load("check_branch")
release = _load("release")

CHANGELOG = """\
# Changelog

The changes of the plugin that you can see, for each release. The newest release is first.

## Unreleased

## 0.3.0 - 2026-12-06

### Added

- Old entry.
"""
FRAGMENT = "Impact: patch\n\n### Fixed\n\n- A repair.\n"
INIT_PY = '"""Beancount MCP server package."""\n__version__ = "0.3.0"\n'
PLUGIN_JSON = "plugin/.claude-plugin/plugin.json"
INIT = "plugin/mcp/beancount_mcp/__init__.py"
PAGE = "plugin/mcp/beancount_mcp/webui/index.html"

LOCAL: dict[str, str] = {}
CI_PUSH = {"GITHUB_ACTIONS": "true", "GITHUB_EVENT_NAME": "push",
           "GITHUB_REF_NAME": "ticket/1-example"}
CI_BY_HAND = {**CI_PUSH, "GITHUB_EVENT_NAME": "workflow_dispatch"}
CI_PR = {"GITHUB_ACTIONS": "true", "GITHUB_EVENT_NAME": "pull_request",
         "GITHUB_HEAD_REF": "ticket/1-example", "GITHUB_BASE_REF": "main",
         "GITHUB_REF_NAME": "7/merge"}
CI_RELEASE_PR = {"GITHUB_ACTIONS": "true", "GITHUB_EVENT_NAME": "pull_request",
                 "GITHUB_HEAD_REF": "release/0.3.1", "GITHUB_BASE_REF": "main",
                 "GITHUB_REF_NAME": "8/merge"}


def _plugin_json(version: str = "0.3.0") -> str:
    return json.dumps({"name": "beancount", "version": version, "license": "MIT"}, indent=2) + "\n"


def _git(root: Path, *args: str) -> str:
    """Run git in root. The run ignores the git config of the machine: the author is fixed and
    no commit or tag is signed. The automatic maintenance of git is off (dev/README.md, section
    "Tests")."""
    env = {**os.environ, "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_SYSTEM": os.devnull,
           "GIT_AUTHOR_NAME": "Test", "GIT_AUTHOR_EMAIL": "test@example.org",
           "GIT_COMMITTER_NAME": "Test", "GIT_COMMITTER_EMAIL": "test@example.org"}
    return subprocess.run(["git", "-c", "maintenance.auto=false", "-c", "gc.auto=0", "-C",
                           str(root), *args], check=True, capture_output=True, text=True,
                          env=env).stdout


def _write(root: Path, path: str, text: str) -> None:
    target = root / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")


def _commit(root: Path, message: str = "Change") -> None:
    _git(root, "add", "--all")
    _git(root, "commit", "--quiet", "--message", message)


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    """A git repository with the release files on main, the tag v0.3.0, and the checked-out
    branch ticket/1-example, without a change."""
    _write(tmp_path, "README.md", "# Example\n")
    _write(tmp_path, "docs/changelog.md", CHANGELOG)
    _write(tmp_path, "changelog.d/README.md", "# Changelog fragments\n")
    _write(tmp_path, PLUGIN_JSON, _plugin_json())
    _write(tmp_path, INIT, INIT_PY)
    _write(tmp_path, "plugin/commands/report.md", "Report.\n")
    _write(tmp_path, PAGE, "<html></html>\n")
    _write(tmp_path, "ui/src/app.ts", "export const a = 1\n")
    _git(tmp_path, "init", "--quiet", "--initial-branch=main")
    _commit(tmp_path, "Release 0.3.0")
    _git(tmp_path, "tag", "v0.3.0")
    _git(tmp_path, "checkout", "--quiet", "-b", "ticket/1-example")
    return tmp_path


def _fragment(root: Path, env: dict[str, str] = LOCAL, base: str = "main") -> int:
    return check_branch.main(["fragment", "--base", base, "--root", str(root)], env)


def _release_pr(root: Path, env: dict[str, str] = CI_RELEASE_PR, base: str = "main") -> int:
    return check_branch.main(["release-pr", "--base", base, "--root", str(root)], env)


def _snapshot(root: Path) -> tuple[dict[str, bytes], str]:
    """Each file of the folder with .git, and the state that git status prints."""
    files = {p.relative_to(root).as_posix(): p.read_bytes()
             for p in sorted(root.rglob("*")) if p.is_file()}
    return files, _git(root, "status", "--porcelain")


# --- Mode fragment ---------------------------------------------------------------------------


@pytest.mark.parametrize("path", ["plugin/commands/report.md", "ui/src/app.ts"])
def test_a_change_of_a_shipped_file_without_a_fragment_fails(repo: Path, capsys, path) -> None:
    _write(repo, path, "changed\n")
    _commit(repo)
    assert _fragment(repo) == 1
    out = capsys.readouterr().out
    assert path in out and "changelog.d/README.md" in out


@pytest.mark.parametrize("path", ["plugin/commands/report.md", "ui/src/app.ts"])
def test_a_change_of_a_shipped_file_with_a_fragment_passes(repo: Path, capsys, path) -> None:
    _write(repo, path, "changed\n")
    _write(repo, "changelog.d/1.md", FRAGMENT)
    _commit(repo)
    assert _fragment(repo) == 0
    assert "The next version is 0.3.1." in capsys.readouterr().out


def test_the_message_names_at_most_5_changed_files(repo: Path, capsys) -> None:
    for number in range(7):
        _write(repo, f"ui/src/new{number}.ts", "export {}\n")
    _commit(repo)
    assert _fragment(repo) == 1
    out = capsys.readouterr().out
    assert sum(f"ui/src/new{number}.ts" in out for number in range(7)) == 5
    assert "and 2 more" in out


def test_a_fragment_without_a_change_of_a_shipped_file_fails_in_a_pull_request(
        repo: Path, capsys) -> None:
    _write(repo, "README.md", "# Example, changed\n")
    _write(repo, "changelog.d/1.md", FRAGMENT)
    _commit(repo)
    assert _fragment(repo, CI_PR) == 1
    out = capsys.readouterr().out
    assert "FAIL: The branch adds a fragment (changelog.d/1.md)" in out
    assert "no file in plugin/ and no file in ui/" in out and "Delete the fragment" in out


@pytest.mark.parametrize("env", [LOCAL, CI_PUSH, CI_BY_HAND])
def test_a_fragment_without_a_change_of_a_shipped_file_gives_a_note_in_each_other_run(
        repo: Path, capsys, env) -> None:
    _write(repo, "changelog.d/1.md", FRAGMENT)
    _commit(repo)
    assert _fragment(repo, env) == 0
    out = capsys.readouterr().out
    assert "Note: The branch adds a fragment (changelog.d/1.md)" in out
    assert "FAIL" not in out and "Passed" in out


def test_a_fragment_that_stops_the_release_fails_also_with_the_note(repo: Path, capsys) -> None:
    _write(repo, "changelog.d/1.md", "### Fixed\n\n- A repair.\n")
    _commit(repo)
    assert _fragment(repo) == 1
    out = capsys.readouterr().out
    assert "Note: " in out and "tools/release.py --next-version stops" in out


def test_a_ticket_branch_without_a_shipped_change_gets_the_note_only_against_main(
        repo: Path, capsys) -> None:
    # The session of the spec adds the fragment when it creates the spec branch (changelog.d/README.md).
    _git(repo, "checkout", "--quiet", "-b", "spec/9-example", "main")
    _write(repo, "changelog.d/9.md", FRAGMENT)
    _commit(repo)
    _git(repo, "checkout", "--quiet", "-b", "ticket/10-example")
    _write(repo, "README.md", "# Example, changed\n")
    _commit(repo)
    assert _fragment(repo, LOCAL, base="spec/9-example") == 0
    assert "Note: " not in capsys.readouterr().out
    assert _fragment(repo, LOCAL, base="main") == 0
    assert "Note: " in capsys.readouterr().out


def test_a_change_of_the_shipped_page_fails_also_with_a_fragment(repo: Path, capsys) -> None:
    _write(repo, PAGE, "<html><body></body></html>\n")
    _write(repo, "changelog.d/1.md", FRAGMENT)
    _commit(repo)
    assert _fragment(repo) == 1
    out = capsys.readouterr().out
    assert PAGE in out and "Only a release commits" in out


def test_a_change_of_webui_py_is_not_a_change_of_the_shipped_page(repo: Path) -> None:
    _write(repo, "plugin/mcp/beancount_mcp/webui.py", "x = 1\n")
    _write(repo, "changelog.d/1.md", FRAGMENT)
    _commit(repo)
    assert _fragment(repo) == 0


def test_a_fragment_that_stops_the_release_fails_with_the_message_of_the_tool(
        repo: Path, capsys) -> None:
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    _write(repo, "changelog.d/1.md", "### Fixed\n\n- A repair.\n")
    _commit(repo)
    assert _fragment(repo) == 1
    out = capsys.readouterr().out
    assert "tools/release.py --next-version stops" in out
    assert 'changelog.d/1.md:1: the line "Impact:" is missing' in out


def test_a_change_of_other_files_without_a_fragment_passes(repo: Path, capsys) -> None:
    _write(repo, "README.md", "# Example, changed\n")
    _write(repo, "tools/new.py", "x = 1\n")
    _commit(repo)
    assert _fragment(repo) == 0
    assert "Passed" in capsys.readouterr().out


def test_a_branch_without_a_change_passes(repo: Path) -> None:
    assert _fragment(repo) == 0


def test_a_change_that_only_the_base_has_does_not_count(repo: Path) -> None:
    _write(repo, "README.md", "# Example, changed\n")
    _commit(repo)
    _git(repo, "checkout", "--quiet", "main")
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    _commit(repo, "A change on main after the start of the branch")
    _git(repo, "checkout", "--quiet", "ticket/1-example")
    assert _fragment(repo) == 0


def test_the_fragment_of_the_spec_branch_counts_for_its_ticket_branch(repo: Path, capsys) -> None:
    _git(repo, "checkout", "--quiet", "-b", "spec/9-example", "main")
    _write(repo, "changelog.d/9.md", FRAGMENT)
    _commit(repo, "The session of the spec adds the fragment")
    _git(repo, "checkout", "--quiet", "-b", "ticket/10-example")
    _write(repo, "plugin/commands/report.md", "changed\n")
    _commit(repo)
    env = {**CI_PR, "GITHUB_HEAD_REF": "ticket/10-example", "GITHUB_BASE_REF": "spec/9-example"}
    assert _fragment(repo, env, base="spec/9-example") == 0
    # Against main, the same branch adds the fragment and changes a shipped file.
    assert _fragment(repo, LOCAL, base="main") == 0
    capsys.readouterr()


def test_a_change_that_is_not_committed_counts(repo: Path, capsys) -> None:
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    assert _fragment(repo) == 1
    assert "ui/src/app.ts" in capsys.readouterr().out
    _write(repo, "changelog.d/1.md", FRAGMENT)
    assert _fragment(repo) == 0


def test_a_new_file_that_git_does_not_track_counts(repo: Path, capsys) -> None:
    _write(repo, "plugin/commands/new.md", "New.\n")
    assert _fragment(repo) == 1
    assert "plugin/commands/new.md" in capsys.readouterr().out


@pytest.mark.parametrize("branch", ["main", "release/0.3.1", "release-work/0.3.1"])
def test_the_check_of_a_branch_does_not_run_on_main_and_on_a_release_branch(
        repo: Path, capsys, branch) -> None:
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    if branch != "main":
        _git(repo, "checkout", "--quiet", "-b", branch)
    else:
        _git(repo, "checkout", "--quiet", "main")
    assert _fragment(repo) == 0
    assert "Not checked" in capsys.readouterr().out


def test_in_the_ci_the_branch_comes_from_the_environment(repo: Path, capsys) -> None:
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    _commit(repo)
    assert _fragment(repo, {**CI_PUSH, "GITHUB_REF_NAME": "main"}) == 0
    assert _fragment(repo, {**CI_PR, "GITHUB_HEAD_REF": "release/0.3.1"}) == 0
    assert _fragment(repo, CI_PUSH) == 1
    assert _fragment(repo, CI_PR) == 1
    capsys.readouterr()


@pytest.mark.parametrize("branch, mode", [
    ("release/0.3.1", "release-pr"),
    ("release-work/0.3.1", "fragment"),
    ("ticket/1-example", "fragment"),
    ("finding/1-example", "fragment"),
    ("spec/9-example", "fragment"),
    ("main", "fragment"),  # a pull request from the branch main of a fork
])
def test_each_pull_request_to_main_gets_exactly_one_of_the_two_checks(
        repo: Path, capsys, branch, mode) -> None:
    # The change breaks the rule of both modes, so each mode that runs fails.
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    _commit(repo)
    env = {**CI_PR, "GITHUB_HEAD_REF": branch}
    assert _fragment(repo, env) == (1 if mode == "fragment" else 0)
    assert ("Not checked" in capsys.readouterr().out) == (mode != "fragment")
    assert _release_pr(repo, env) == (1 if mode == "release-pr" else 0)
    assert ("Not checked" in capsys.readouterr().out) == (mode != "release-pr")


def test_a_pull_request_from_a_release_work_branch_to_main_names_the_right_target(
        repo: Path, capsys) -> None:
    _write(repo, PAGE, "<p>new page</p>\n")
    _commit(repo)
    assert _fragment(repo, {**CI_PR, "GITHUB_HEAD_REF": "release-work/0.3.1"}) == 1
    out = capsys.readouterr().out
    assert "Close the pull request and open it into release/0.3.1" in out
    # The repairs of a ticket branch would damage the release.
    assert "Restore each file" not in out and "Add one" not in out


def _set_origin_main(root: Path) -> None:
    _git(root, "update-ref", "refs/remotes/origin/main", "main")


@pytest.mark.parametrize("path, result", [("README.md", 0), ("ui/src/app.ts", 1)])
def test_the_default_base_is_origin_main(repo: Path, capsys, path, result) -> None:
    _set_origin_main(repo)
    _write(repo, path, "changed\n")
    _commit(repo)
    assert check_branch.main(["fragment", "--root", str(repo)], LOCAL) == result
    assert "Not checked" not in capsys.readouterr().out


def test_without_the_base_the_check_fails_in_the_ci(repo: Path, capsys) -> None:
    assert _fragment(repo, CI_PR, base="origin/main") == 1
    out = capsys.readouterr().out
    assert "cannot find the base" in out and "origin/main" in out


def test_without_the_base_the_check_passes_outside_the_ci_and_prints_the_reason(
        repo: Path, capsys) -> None:
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    _commit(repo)
    assert _fragment(repo, LOCAL, base="origin/main") == 0
    out = capsys.readouterr().out
    assert "Not checked" in out and "the ref origin/main is not in this clone" in out


def test_without_a_shared_commit_the_check_fails_in_the_ci(repo: Path, capsys) -> None:
    _git(repo, "checkout", "--quiet", "--orphan", "other")
    _commit(repo, "A commit without a parent")
    _git(repo, "checkout", "--quiet", "ticket/1-example")
    assert _fragment(repo, CI_PR, base="other") == 1
    assert "no shared commit" in capsys.readouterr().out
    assert _fragment(repo, LOCAL, base="other") == 0


def test_outside_a_git_repository_the_check_fails_only_in_the_ci(
        tmp_path: Path, capsys, monkeypatch) -> None:
    # GIT_CEILING_DIRECTORIES: git does not look for a repository above the temporary folder.
    monkeypatch.setenv("GIT_CEILING_DIRECTORIES", str(tmp_path.parent))
    assert _fragment(tmp_path, CI_PR) == 1
    assert _fragment(tmp_path, LOCAL) == 0
    assert "is not in a git repository" in capsys.readouterr().out


def test_a_base_that_looks_like_an_option_is_only_a_name(repo: Path, capsys) -> None:
    target = repo / "written-by-git"
    argv = ["fragment", f"--base=--output={target}", "--root", str(repo)]
    assert check_branch.main(argv, CI_PR) == 1
    assert "cannot find the base" in capsys.readouterr().out
    assert not target.exists()


@pytest.mark.parametrize("env", [LOCAL, CI_PR])
def test_the_check_of_a_branch_changes_no_file(repo: Path, env) -> None:
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    _write(repo, "changelog.d/1.md", FRAGMENT)
    _git(repo, "add", "ui/src/app.ts")
    before = _snapshot(repo)
    assert _fragment(repo, env) == 0
    assert _snapshot(repo) == before


# --- Mode release-pr -------------------------------------------------------------------------


@pytest.fixture
def release_pr(repo: Path) -> Path:
    """The branch release/0.3.1 with the commit of a real release: main has one fragment, and
    tools/release.py wrote the release. The commit also changes the shipped page."""
    _git(repo, "checkout", "--quiet", "main")
    _write(repo, "ui/src/app.ts", "export const a = 2\n")
    _write(repo, "changelog.d/1.md", FRAGMENT)
    _commit(repo, "A change with a fragment")
    _git(repo, "checkout", "--quiet", "-b", "release/0.3.1")
    assert release.main(["--date", "2026-12-28", "--root", str(repo)]) == 0
    _write(repo, PAGE, "<html><body>0.3.1</body></html>\n")
    _write(repo, "plugin/mcp/beancount_mcp/webui/assets/app.js.gz", "bytes\n")
    _commit(repo, "Release 0.3.1")
    return repo


def test_a_release_of_the_release_tool_passes(release_pr: Path, capsys) -> None:
    assert _release_pr(release_pr) == 0
    out = capsys.readouterr().out
    assert "Passed" in out and "version 0.3.1" in out


def test_the_check_of_a_release_pr_runs_only_for_a_pull_request_from_release_to_main(
        release_pr: Path, capsys) -> None:
    _write(release_pr, "README.md", "# Example, changed\n")
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    for env in (LOCAL,
                {**CI_RELEASE_PR, "GITHUB_EVENT_NAME": "push"},
                {**CI_RELEASE_PR, "GITHUB_HEAD_REF": "release-work/0.3.1"},
                {**CI_RELEASE_PR, "GITHUB_HEAD_REF": "ticket/1-example"},
                {**CI_RELEASE_PR, "GITHUB_BASE_REF": "spec/9-example"}):
        assert _release_pr(release_pr, env) == 0
    assert "Not checked" in capsys.readouterr().out


def test_the_check_compares_a_release_pr_with_the_shared_commit_of_the_base(release_pr: Path) -> None:
    _git(release_pr, "checkout", "--quiet", "main")
    _write(release_pr, "README.md", "# Example, changed on main\n")
    _commit(release_pr, "A change on main after the start of the release")
    _git(release_pr, "checkout", "--quiet", "release/0.3.1")
    assert _release_pr(release_pr) == 0


@pytest.mark.parametrize("path, text", [
    (PLUGIN_JSON, _plugin_json("0.3.1").replace('"MIT"', '"Other"')),
    (INIT, INIT_PY.replace("0.3.0", "0.3.1") + "import os\n"),
])
def test_another_change_of_a_version_file_fails(release_pr: Path, capsys, path, text) -> None:
    _write(release_pr, path, text)
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    out = capsys.readouterr().out
    assert f"{path}: the file differs from the base in more than the value of the version" in out


def test_two_different_versions_fail(release_pr: Path, capsys) -> None:
    _write(release_pr, INIT, INIT_PY.replace("0.3.0", "0.3.2"))
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    assert f"{INIT}: the version is 0.3.2" in capsys.readouterr().out


@pytest.mark.parametrize("version", ["0.3.0", "0.2.9", "0.3"])
def test_a_release_pr_without_a_higher_version_fails(release_pr: Path, capsys, version) -> None:
    _write(release_pr, PLUGIN_JSON, _plugin_json(version))
    _write(release_pr, INIT, INIT_PY.replace("0.3.0", version))
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    out = capsys.readouterr().out
    assert f"the version {version} is not higher than the version 0.3.0 of the base" in out


@pytest.mark.parametrize("path, text, rule", [
    ("changelog.d/2.md", FRAGMENT, "A release only deletes files of changelog.d/"),
    ("changelog.d/README.md", "# Changelog fragments, changed\n", "A release does not change it"),
])
def test_a_new_or_changed_file_of_the_fragment_folder_fails(
        release_pr: Path, capsys, path, text, rule) -> None:
    _write(release_pr, path, text)
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    out = capsys.readouterr().out
    assert f"{path}: " in out and rule in out


def test_a_changed_fragment_fails(repo: Path, capsys) -> None:
    _git(repo, "checkout", "--quiet", "main")
    _write(repo, "changelog.d/1.md", FRAGMENT)
    _write(repo, "changelog.d/2.md", FRAGMENT)
    _commit(repo, "Two fragments")
    _git(repo, "checkout", "--quiet", "-b", "release/0.3.1")
    assert release.main(["--date", "2026-12-28", "--root", str(repo)]) == 0
    _git(repo, "checkout", "--quiet", "main", "--", "changelog.d/2.md")
    _write(repo, "changelog.d/2.md", FRAGMENT + "- One more entry.\n")
    _commit(repo, "Release 0.3.1")
    assert _release_pr(repo) == 1
    assert "changelog.d/2.md: the file is new or changed" in capsys.readouterr().out


@pytest.mark.parametrize("path", [PLUGIN_JSON, INIT, "docs/changelog.md"])
def test_a_change_of_the_line_endings_fails(release_pr: Path, capsys, path) -> None:
    target = release_pr / path
    target.write_bytes(target.read_bytes().replace(b"\n", b"\r\n"))
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    assert f"FAIL: {path}: " in capsys.readouterr().out


@pytest.mark.parametrize("path", [PLUGIN_JSON, INIT, "docs/changelog.md"])
def test_a_change_of_the_file_mode_fails(release_pr: Path, capsys, path) -> None:
    _git(release_pr, "update-index", "--chmod=+x", path)
    _git(release_pr, "commit", "--quiet", "--message", "File mode")
    assert _release_pr(release_pr) == 1
    assert f"{path}: the file mode changed from 100644 to 100755" in capsys.readouterr().out


def test_a_changelog_without_its_last_newline_fails(release_pr: Path, capsys) -> None:
    target = release_pr / "docs" / "changelog.md"
    target.write_bytes(target.read_bytes().rstrip(b"\n"))
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    assert "a line of the base is gone or changed" in capsys.readouterr().out


def _edit_changelog(root: Path, old: str, new: str) -> None:
    path = root / "docs" / "changelog.md"
    text = path.read_text(encoding="utf-8")
    assert text.count(old) == 1, text
    path.write_text(text.replace(old, new), encoding="utf-8")
    _commit(root)


@pytest.mark.parametrize("old, new, rule", [
    ("- Old entry.\n", "", "a line of the base is gone or changed"),
    ("- Old entry.\n", "- Old entry, changed.\n", "a line of the base is gone or changed"),
    ("- Old entry.\n", "- Old entry.\n- One more old entry.\n", "a new line is outside the section"),
    ("# Changelog\n", "# Changelog\n\nA new line at the start.\n", "a new line is outside"),
    ("## Unreleased\n", "## Unreleased\n\n- An entry.\n", "is not directly under"),
    ("## 0.3.1 - 2026-12-28\n", "## 0.3.2 - 2026-12-28\n", "is not directly under"),
])
def test_a_wrong_change_of_the_changelog_fails(release_pr: Path, capsys, old, new, rule) -> None:
    _edit_changelog(release_pr, old, new)
    assert _release_pr(release_pr) == 1
    out = capsys.readouterr().out
    assert "docs/changelog.md:" in out and rule in out


def test_a_release_pr_without_a_new_section_fails(release_pr: Path, capsys) -> None:
    _git(release_pr, "checkout", "--quiet", "main", "--", "docs/changelog.md")
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    assert 'the section "## 0.3.1 - <date>" is not directly under' in capsys.readouterr().out


def test_one_more_entry_in_the_new_section_passes(release_pr: Path) -> None:
    _edit_changelog(release_pr, "- A repair.\n", "- A repair.\n- One more repair.\n")
    assert _release_pr(release_pr) == 0


@pytest.mark.parametrize("path", ["README.md", "ui/src/app.ts", "plugin/commands/report.md",
                                  "plugin/mcp/beancount_mcp/webui.py", "tools/new.py"])
def test_another_changed_file_fails(release_pr: Path, capsys, path) -> None:
    _write(release_pr, path, "changed by the release\n")
    _commit(release_pr)
    assert _release_pr(release_pr) == 1
    assert f"{path}: a release does not change this file" in capsys.readouterr().out


def test_a_deleted_file_of_the_shipped_page_passes(release_pr: Path) -> None:
    _git(release_pr, "rm", "--quiet", "plugin/mcp/beancount_mcp/webui/assets/app.js.gz")
    _commit(release_pr)
    assert _release_pr(release_pr) == 0


def test_without_the_base_the_check_of_a_release_pr_fails_in_the_ci(
        release_pr: Path, capsys) -> None:
    assert _release_pr(release_pr, base="origin/main") == 1
    assert "cannot find the base" in capsys.readouterr().out


def test_the_check_of_a_release_pr_changes_no_file(release_pr: Path) -> None:
    before = _snapshot(release_pr)
    assert _release_pr(release_pr) == 0
    assert _snapshot(release_pr) == before


# --- The rule of the changelog, on lines --------------------------------------------------------

OLD = ["# Changelog", "", "## Unreleased", "", "## 0.3.0 - 2026-12-06", "", "- Old entry."]
SECTION = ["## 0.3.1 - 2026-12-28", "", "### Fixed", "", "- A repair.", ""]


def test_the_changelog_rule_passes_for_the_section_under_unreleased() -> None:
    assert check_branch.changelog_problem(OLD, OLD[:4] + SECTION + OLD[4:], "0.3.1") is None


def test_the_changelog_rule_passes_when_the_base_has_no_blank_line_under_unreleased() -> None:
    old = OLD[:3] + OLD[4:]
    assert check_branch.changelog_problem(old, OLD[:4] + SECTION + OLD[4:], "0.3.1") is None


def test_the_changelog_rule_passes_for_the_first_release() -> None:
    old = OLD[:4]
    assert check_branch.changelog_problem(old, old + SECTION[:-1], "0.3.1") is None


def test_the_changelog_rule_fails_without_new_lines() -> None:
    new = OLD[:4] + SECTION + OLD[4:]
    assert "has no new line" in check_branch.changelog_problem(new, new, "0.3.1")


def test_the_changelog_rule_fails_without_the_heading_unreleased() -> None:
    new = [line for line in OLD[:4] + SECTION + OLD[4:] if line != "## Unreleased"]
    assert '"## Unreleased" is missing' in check_branch.changelog_problem(OLD, new, "0.3.1")


def test_the_changelog_rule_fails_for_a_second_new_section() -> None:
    second = ["## 0.2.9 - 2026-12-01", "", "- A made-up entry.", ""]
    new = OLD[:4] + SECTION + second + OLD[4:]
    assert "a new line is outside the section" in check_branch.changelog_problem(OLD, new, "0.3.1")
