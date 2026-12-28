"""Adversarial tests for tools/check_size.mjs: the two size limits of the installed plugin
(ticket #496, spec #455, Q12 and Q13).

Limit 1: a built page has at most 1,000,000 bytes. Limit 2: the files of plugin/ that git tracks,
without the built page, have at most 1,500,000 bytes. Each test gives the script a made-up page
build or a made-up repository. No test builds the page.

The tests need Node.js. The tests of limit 2 also need git.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "tools" / "check_size.mjs"
SHIPPED = ROOT / "plugin" / "mcp" / "beancount_mcp" / "webui"
WEBUI = Path("plugin") / "mcp" / "beancount_mcp" / "webui"

pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="needs Node.js")
needs_git = pytest.mark.skipif(not shutil.which("git"), reason="needs git")


def check_size(*arguments: object) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["node", str(SCRIPT), *map(str, arguments)], capture_output=True, text=True, timeout=60)


def write(path: Path, size: int) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"x" * size)
    return path


def snapshot(folder: Path) -> dict[str, tuple[int, int]]:
    return {p.relative_to(folder).as_posix(): (p.stat().st_mtime_ns, p.stat().st_size)
            for p in sorted(folder.rglob("*")) if p.is_file()}


# ------------------------------------------------------------------ limit 1: the built page ---
def page_build(folder: Path, script: int, licences: int = 100_000) -> Path:
    """A made-up page build: index.html (300 bytes), the gzip file of the script, LICENSES.txt."""
    write(folder / "index.html", 300)
    write(folder / "assets" / "index.js.gz", script)
    write(folder / "LICENSES.txt", licences)
    return folder


def test_a_page_below_the_limit_passes_and_the_line_has_the_size_and_the_limit(tmp_path):
    build = page_build(tmp_path / "build", 800_000)
    before, shipped_before = snapshot(build), snapshot(SHIPPED)
    summary = tmp_path / "size-page"
    result = check_size("--page", build, "--summary", summary)
    assert result.returncode == 0, result.stdout + result.stderr
    # 300 + 800,000 + 100,000, and 65 bytes for sources.sha256, which the build does not write.
    line = "The built page: 900,365 of 1,000,000 bytes (90 %), 4 files"
    assert line in result.stdout
    assert summary.read_text(encoding="utf-8") == line + "\n"
    # The check writes nothing into the build and nothing into the shipped page.
    assert snapshot(build) == before
    assert snapshot(SHIPPED) == shipped_before


def test_a_page_of_exactly_the_limit_passes_and_one_more_byte_fails(tmp_path):
    build = page_build(tmp_path / "build", 899_635)
    assert check_size("--page", build).returncode == 0
    write(build / "assets" / "index.js.gz", 899_636)
    result = check_size("--page", build)
    assert result.returncode == 1
    assert "The built page has 1,000,001 bytes. The limit is 1,000,000 bytes" in result.stderr
    assert "It is 1 bytes above the limit." in result.stderr


def test_a_page_above_the_limit_fails_and_names_the_size_the_limit_and_the_largest_files(tmp_path):
    build = page_build(tmp_path / "build", 1_100_000)
    for index in range(4):
        write(build / "assets" / f"small-{index}.txt", 10 + index)
    summary = tmp_path / "size-page"
    result = check_size("--page", build, "--summary", summary)
    assert result.returncode == 1, result.stdout + result.stderr
    assert "The built page has 1,200,411 bytes. The limit is 1,000,000 bytes (spec #455, Q12)." in result.stderr
    assert "It is 200,411 bytes above the limit." in result.stderr
    # The 5 largest files, the largest first. The smaller files are not in the message.
    _, _, files = result.stderr.partition("The 5 largest files:\n")
    names = [line.split(None, 1)[1] for line in files.splitlines()[:5]]
    assert names[:3] == ["assets/index.js.gz", "LICENSES.txt", "index.html"]
    assert names[3].startswith("sources.sha256") and names[4] == "assets/small-3.txt"
    assert "1,100,000  assets/index.js.gz" in result.stderr
    assert "small-0.txt" not in result.stderr
    # The message tells who raises a limit. The summary of tools/check.sh still gets the size.
    assert "Only a spec raises a limit" in result.stderr
    assert "1,200,411 of 1,000,000 bytes (120 %)" in summary.read_text(encoding="utf-8")


def test_the_page_check_counts_a_sources_hash_of_the_folder_one_time(tmp_path):
    build = page_build(tmp_path / "build", 800_000)
    write(build / "sources.sha256", 65)
    result = check_size("--page", build)
    assert "The built page: 900,365 of 1,000,000 bytes (90 %), 4 files" in result.stdout


def test_a_page_above_the_limit_names_the_largest_packages_of_the_bundle(tmp_path):
    build = page_build(tmp_path / "build", 1_100_000)
    packages = tmp_path / "build.packages.json"
    packages.write_text(json.dumps({
        "react": 9_000, "@elastic/eui": 3_000_000, "lodash": 700_000, "ui/src": 480_000,
        "@elastic/charts": 1_200_000, "moment": 160_000, "tiny": 1}), encoding="utf-8")
    result = check_size("--page", build, "--packages", packages)
    assert result.returncode == 1
    _, _, lines = result.stderr.partition("The 5 largest packages of the bundle")
    names = [line.split()[1] for line in lines.splitlines()[1:6]]
    assert names == ["@elastic/eui", "@elastic/charts", "lodash", "ui/src", "moment"]
    assert "react" not in lines and "tiny" not in lines
    # A page below the limit does not print the packages.
    small = check_size("--page", page_build(tmp_path / "small", 10), "--packages", packages)
    assert small.returncode == 0 and "packages" not in small.stdout + small.stderr


def test_a_broken_or_missing_packages_file_does_not_hide_the_size(tmp_path):
    build = page_build(tmp_path / "build", 1_100_000)
    broken = tmp_path / "broken.json"
    broken.write_text("{", encoding="utf-8")
    for packages in (broken, tmp_path / "missing.json"):
        result = check_size("--page", build, "--packages", packages)
        assert result.returncode == 1
        assert "The built page has 1,200,365 bytes" in result.stderr
        assert "packages of the bundle" not in result.stderr


def test_the_page_check_refuses_a_folder_without_a_page(tmp_path):
    result = check_size("--page", tmp_path)
    assert result.returncode == 1 and "has no index.html" in result.stderr


# ------------------------------------------------ limit 2: the tracked files of plugin/ ---
def repository(root: Path, files: dict[str, int]) -> Path:
    """A made-up repository. git tracks each file of `files` (path → bytes). It has no commit."""
    for name, size in files.items():
        write(root / name, size)
    subprocess.run(["git", "init", "-q", str(root)], check=True, capture_output=True)
    subprocess.run(["git", "-C", str(root), "add", "--", *files], check=True, capture_output=True)
    return root


PLUGIN_FILES = {
    "plugin/mcp/beancount_mcp/server.py": 400_000,
    "plugin/skills/debt-plan/SKILL.md": 20_000,
    "plugin/commands/status.md": 3_000,
    "plugin/README.md": 9_000,
    "plugin/uv.lock": 300_000,
    "plugin/pyproject.toml": 2_000,
}


@needs_git
def test_a_plugin_below_the_limit_passes_and_the_line_has_the_size_and_the_limit(tmp_path):
    root = repository(tmp_path / "repo", PLUGIN_FILES)
    summary = tmp_path / "size-plugin"
    result = check_size("--plugin", "--root", root, "--summary", summary)
    assert result.returncode == 0, result.stdout + result.stderr
    line = "The folder plugin/ without the built page: 734,000 of 1,500,000 bytes (48 %), 6 files"
    assert line in result.stdout
    assert summary.read_text(encoding="utf-8") == line + "\n"


@needs_git
def test_a_tracked_file_of_2_mb_in_the_skills_fails_and_the_message_names_the_file(tmp_path):
    root = repository(tmp_path / "repo", {**PLUGIN_FILES, "plugin/skills/debt-plan/table.csv": 2_000_000})
    result = check_size("--plugin", "--root", root)
    assert result.returncode == 1, result.stdout + result.stderr
    assert ("The folder plugin/ without the built page has 2,734,000 bytes. "
            "The limit is 1,500,000 bytes (spec #455, Q12).") in result.stderr
    assert "It is 1,234,000 bytes above the limit." in result.stderr
    _, _, files = result.stderr.partition("The 5 largest files:\n")
    lines = files.splitlines()
    assert lines[0].split() == ["2,000,000", "plugin/skills/debt-plan/table.csv"]
    assert [line.split()[1] for line in lines[1:5]] == [
        "plugin/mcp/beancount_mcp/server.py", "plugin/uv.lock",
        "plugin/skills/debt-plan/SKILL.md", "plugin/README.md"]
    assert "plugin/pyproject.toml" not in result.stderr
    assert "Only a spec raises a limit" in result.stderr


@needs_git
def test_the_plugin_check_leaves_out_the_built_page_and_each_file_outside_the_plugin(tmp_path):
    root = repository(tmp_path / "repo", {
        **PLUGIN_FILES,
        (WEBUI / "assets" / "index.js.gz").as_posix(): 5_000_000,
        "ui/package-lock.json": 5_000_000,
        "plugin-notes.md": 5_000_000,
    })
    result = check_size("--plugin", "--root", root)
    assert result.returncode == 0, result.stdout + result.stderr
    assert "734,000 of 1,500,000 bytes (48 %), 6 files" in result.stdout


@needs_git
def test_the_plugin_check_counts_only_the_files_that_git_tracks(tmp_path):
    root = repository(tmp_path / "repo", PLUGIN_FILES)
    # A file that git does not track, for example .venv or a cache, is not in an installation
    # from git.
    write(root / "plugin" / ".venv" / "lib.so", 9_000_000)
    assert check_size("--plugin", "--root", root).returncode == 0
    # A file counts after `git add`, before a commit.
    subprocess.run(["git", "-C", str(root), "add", "-f", "plugin/.venv/lib.so"], check=True)
    result = check_size("--plugin", "--root", root)
    assert result.returncode == 1 and "plugin/.venv/lib.so" in result.stderr


@needs_git
def test_the_plugin_check_names_a_file_with_a_space_and_an_umlaut(tmp_path):
    root = repository(tmp_path / "repo", {**PLUGIN_FILES, "plugin/skills/große tabelle.csv": 2_000_000})
    result = check_size("--plugin", "--root", root)
    assert result.returncode == 1
    assert "2,000,000  plugin/skills/große tabelle.csv" in result.stderr


@needs_git
def test_the_plugin_check_fails_without_a_repository_or_without_a_tracked_file(tmp_path):
    no_repository = check_size("--plugin", "--root", tmp_path)
    assert no_repository.returncode == 1 and "git does not list" in no_repository.stderr
    root = repository(tmp_path / "repo", {"README.md": 10})
    empty = check_size("--plugin", "--root", root)
    assert empty.returncode == 1 and "git tracks no file" in empty.stderr


@needs_git
def test_the_plugin_of_this_repository_is_below_its_limit():
    result = check_size("--plugin")
    assert result.returncode == 0, result.stdout + result.stderr
    assert re.search(r"of 1,500,000 bytes \(\d+ %\), \d+ files", result.stdout)


# ------------------------------------------------------------------------------ the script ---
@pytest.mark.parametrize("arguments", [
    [], ["--help"], ["--page"], ["--build-page"], ["--page", "x", "--root", "y"],
    ["--plugin", "--packages", "x"], ["--plugin", "--summary"], ["--page", "--summary", "x"],
], ids=lambda arguments: " ".join(arguments) or "no argument")
def test_the_script_tells_its_usage(arguments):
    result = check_size(*arguments)
    assert result.returncode == 2 and "Usage" in result.stderr


def test_the_two_limits_are_constants_in_one_place():
    """Q12 of spec #455: 1 MB is 1,000,000 bytes. Only tools/check_size.mjs holds the numbers."""
    script = SCRIPT.read_text(encoding="utf-8")
    assert re.search(r"page: 1_000_000,", script) and re.search(r"plugin: 1_500_000,", script)
    block = script.split("const LIMITS = {", 1)[0].rsplit("/**", 1)[1]
    assert "spec #455, Q12" in block and "Only a spec raises a limit" in block
    # No other check script and no test of the page holds a limit of its own.
    for other in ("check.sh", "check_page_build.mjs", "check_page_run.mjs", "page_build.mjs"):
        code = "\n".join(line for line in (ROOT / "tools" / other).read_text(encoding="utf-8").splitlines()
                         if not line.lstrip().startswith(("#", "//")))
        assert not re.search(r"1[_,.]?[05]00[_,.]?000", code), other


# ------------------------------------------------------------- tools/check.sh and the CI ---
def test_check_runs_both_limits_without_a_flag_and_prints_both_sizes():
    script = (ROOT / "tools" / "check.sh").read_text(encoding="utf-8")
    python = script.split("part_python() {", 1)[1].split("\n}\n", 1)[0]
    assert 'run "plugin size" plugin_size' in python
    assert 'node tools/check_size.mjs --plugin --summary "$tmp/size-plugin"' in script
    assert 'node tools/check_size.mjs --build-page "$page_build" --summary "$tmp/size-page"' in script
    # The size of the page runs after the build of ui, with and without --serial.
    ui = script.split("part_ui() {", 1)[1].split("\n}\n", 1)[0]
    assert ui.count("ui_page_size") == 2
    assert re.search(r"ui_build\n\s+ui_page_size\n\s+ui_tests", ui)
    assert "{ results=ui-build; ui_build; ui_page_size; }" in ui
    # The build is in the temporary folder of the run, not in the repository.
    assert 'page_build="$tmp/page"' in script
    # The summary prints the two lines.
    summary = script.split("== Summary", 1)[1]
    assert 'for name in plugin page; do' in summary and 'cat "$tmp/size-$name"' in summary


def test_the_steps_of_the_page_use_the_build_of_the_size_step():
    """One run of --page or --page-run builds the page one time."""
    script = (ROOT / "tools" / "check.sh").read_text(encoding="utf-8")
    for function, tool in (("shipped_page", "check_page_build.mjs"), ("page_run_step", "check_page_run.mjs")):
        body = script.split(f"{function}() {{", 1)[1].split("\n}\n", 1)[0]
        assert f'node tools/{tool} --built "$page_build"' in body
    # The three scripts share one build function.
    for tool in ("check_size.mjs", "check_page_build.mjs", "check_page_run.mjs"):
        code = (ROOT / "tools" / tool).read_text(encoding="utf-8")
        assert "from './page_build.mjs'" in code and "buildPage(" in code
        assert "'--mode', 'page'" not in code


def test_the_page_build_names_no_package_file_without_the_variable():
    """The plugin of the packages changes nothing in `npm run build:page`."""
    plugin = (ROOT / "ui" / "scripts" / "pagePackages.mjs").read_text(encoding="utf-8")
    assert "process.env.PAGE_PACKAGES_FILE" in plugin and "if (!file) return;" in plugin
    assert "emitFile" not in plugin
    package = json.loads((ROOT / "ui" / "package.json").read_text(encoding="utf-8"))
    assert "PAGE_PACKAGES_FILE" not in package["scripts"]["build:page"]
