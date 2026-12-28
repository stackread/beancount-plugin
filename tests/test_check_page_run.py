"""Adversarial tests for tools/check_page_run.mjs: the check that opens each page of a built page
(ticket #490, spec #455, Q15).

Each test gives the script a small made-up page build. The script serves it with the real server
of the page and a new Testbuch (tools/page_run_server.py) and opens it in Chromium.

The tests need Node, uv, and Playwright with its Chromium in plugin/ui (dev/README.md, section
"Tests"). Without them, pytest skips the tests that open a page, as the tests of tools/ui_look.mjs.
"""
from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

import pytest

from test_ui_look import _START_ERROR, BROWSERS, ROOT

SCRIPT = ROOT / "tools" / "check_page_run.mjs"
SHIPPED = ROOT / "plugin" / "mcp" / "beancount_mcp" / "webui"
# Read at import, before conftest.py gives each test its own HOME: uv keeps its cache there.
REAL_HOME = str(Path.home())

needs_browser = pytest.mark.skipif(
    _START_ERROR is not None or not shutil.which("uv"),
    reason=f"needs uv and the Chromium of the Playwright of plugin/ui: {_START_ERROR or 'uv is missing'} "
           "(dev/README.md, section \"Tests\")")

INDEX = """<!doctype html>
<html lang="de">
<head><meta charset="utf-8"><title>Haushaltsbuch</title><link rel="icon" href="data:,"></head>
<body>
<nav aria-label="Navigation"><a href="#a">Erste Seite</a> <a href="#b">Zweite Seite</a></nav>
<main></main>
<script type="module" src="/assets/index.js"></script>
</body>
</html>
"""

# The app of the made-up page: it follows the hash, as the real app does. `ON_B` runs when the
# second page opens.
APP = """const main = document.querySelector('main');
function show() {
  const hash = window.location.hash || '#a';
  main.innerHTML = '<h1>Seite ' + hash + '</h1>';
  if (hash === '#b') { ON_B }
}
window.addEventListener('hashchange', show);
show();
"""

MISSING_FILE = "const s = document.createElement('script'); s.src = '/assets/missing.js'; document.head.append(s);"
CONSOLE_ERROR = "console.error('Moment Timezone has no data for UTC');"
NOT_FOUND = "main.innerHTML = '<h2>Seite nicht gefunden</h2>';"
# A page with states: a button that shows an icon after a click, and a button without a problem.
# The built page writes this message for an icon outside its list (plugin/ui/scripts/pageCuts.mjs).
NO_ICON = 'The page does not hold the icon "rocket". Add it to the list plugin/ui/src/app/bundledIcons.ts.'
BUTTONS = ("main.innerHTML = '<h1>Zweite Seite</h1><button aria-label=\"Details öffnen\">+</button>"
           "<button>Spalten auswählen</button><button>Spalten auswählen</button>';"
           "main.querySelector('button').addEventListener('click', () => console.error('" + NO_ICON + "'));"
           "main.querySelectorAll('button')[1].addEventListener('click', () => { window.location.hash = '#a'; });")
ERROR_STATE = ("main.innerHTML = '<h1>Zweite Seite</h1><div class=\"euiPanel euiPanel--danger euiEmptyPrompt\">"
               "<h2>Die Seite kann das Buch nicht lesen</h2></div>';")


def page_build(folder: Path, on_b: str = "") -> Path:
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(INDEX, encoding="utf-8")
    (folder / "assets" / "index.js").write_text(APP.replace("ON_B", on_b), encoding="utf-8")
    return folder


def page_run(*arguments: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["node", str(SCRIPT), *arguments], capture_output=True, text=True, timeout=300,
        env={**os.environ, "HOME": REAL_HOME, "PLAYWRIGHT_BROWSERS_PATH": BROWSERS})


def snapshot(folder: Path) -> dict[str, tuple[int, bytes]]:
    return {p.relative_to(folder).as_posix(): (p.stat().st_mtime_ns, p.read_bytes())
            for p in sorted(folder.rglob("*")) if p.is_file()}


@needs_browser
def test_the_check_passes_and_names_each_page_that_it_opened(tmp_path):
    build = page_build(tmp_path / "build")
    before, shipped_before = snapshot(build), snapshot(SHIPPED)
    result = page_run(str(build))
    assert result.returncode == 0, result.stdout + result.stderr
    assert "ok    Erste Seite (#a), 0 states" in result.stdout
    assert "ok    Zweite Seite (#b), 0 states" in result.stdout
    assert "Each of the 3 pages opens without an error." in result.stdout
    # The check writes nothing into the folder of the page and nothing into the shipped page.
    assert snapshot(build) == before
    assert snapshot(SHIPPED) == shipped_before


@needs_browser
def test_the_check_fails_on_a_request_for_a_file_that_the_server_does_not_have(tmp_path):
    result = page_run(str(page_build(tmp_path / "build", MISSING_FILE)))
    assert result.returncode == 1, result.stdout + result.stderr
    assert "ok    Erste Seite (#a)" in result.stdout
    assert "FAIL  Zweite Seite (#b)" in result.stdout
    # The message names the page and the request.
    page, _, problems = result.stderr.partition("Zweite Seite (#b)")
    assert "1 of 3 pages" in page
    assert "request with status 404: GET /assets/missing.js" in problems
    assert "Erste Seite" not in result.stderr


@needs_browser
def test_the_check_fails_on_a_console_error_and_names_the_page_and_the_text(tmp_path):
    result = page_run(str(page_build(tmp_path / "build", CONSOLE_ERROR)))
    assert result.returncode == 1, result.stdout + result.stderr
    assert "FAIL  Zweite Seite (#b)" in result.stdout
    _, _, problems = result.stderr.partition("Zweite Seite (#b)")
    assert "console error: Moment Timezone has no data for UTC" in problems
    assert "Erste Seite" not in result.stderr


@needs_browser
@pytest.mark.parametrize(("on_b", "message"), [
    (NOT_FOUND, 'the page shows "Seite nicht gefunden"'),
    (ERROR_STATE, 'the page shows an error state: "Die Seite kann das Buch nicht lesen"'),
], ids=["not found", "error state"])
def test_the_check_fails_on_a_page_that_shows_no_content(tmp_path, on_b, message):
    result = page_run(str(page_build(tmp_path / "build", on_b)))
    assert result.returncode == 1, result.stdout + result.stderr
    _, _, problems = result.stderr.partition("Zweite Seite (#b)")
    assert message in problems


@needs_browser
def test_the_check_opens_the_states_of_a_page_and_fails_on_an_icon_that_the_page_does_not_hold(tmp_path):
    result = page_run(str(page_build(tmp_path / "build", BUTTONS)))
    assert result.returncode == 1, result.stdout + result.stderr
    # A page without a button has no state. Two buttons with the same name are one state.
    assert "ok    Erste Seite (#a), 0 states" in result.stdout
    assert "FAIL  Zweite Seite (#b), 2 states" in result.stdout
    # The message names the page, the state and the icon.
    _, _, problems = result.stderr.partition("Zweite Seite (#b)")
    assert f'click "Details öffnen": console error: {NO_ICON}' in problems
    # A click that opens a different address is no problem: the check opens the page again.
    assert "Spalten auswählen" not in problems


def test_the_check_refuses_a_folder_without_a_page_and_tells_its_usage(tmp_path):
    if not shutil.which("node"):
        pytest.skip("needs Node.js")
    empty = page_run(str(tmp_path))
    assert empty.returncode == 1 and "has no index.html" in empty.stderr
    usage = page_run("--help")
    assert usage.returncode == 2 and "Usage" in usage.stderr


# ------------------------------------------------------------- tools/check.sh and the CI ---
def test_check_runs_the_page_run_only_with_its_flag():
    script = (ROOT / "tools" / "check.sh").read_text(encoding="utf-8")
    assert "--page-run)" in script
    body = script.split("part_ui() {", 1)[1].split("\n}\n", 1)[0]
    # The step is in the part ui, after the install, and only with the flag.
    assert 'if [ "$page_run" -eq 1 ]; then' in body
    assert 'run "page run" page_run_step' in body
    assert 'skip "page run" "no --page-run"' in body
    assert "node tools/check_page_run.mjs" in script
    usage = subprocess.run(
        ["bash", str(ROOT / "tools" / "check.sh"), "--help"], capture_output=True, text=True)
    assert usage.returncode == 0 and "--page-run" in usage.stdout


def test_the_ci_runs_the_page_run_only_for_a_pull_request_from_a_release_branch():
    workflow = (ROOT / ".github" / "workflows" / "tests.yml").read_text(encoding="utf-8")
    runs = [line.strip() for line in workflow.splitlines() if "tools/check.sh --part ui" in line]
    assert len(runs) == 1, runs
    assert "startsWith(github.head_ref, 'release/') && '--page --page-run' || ''" in runs[0]
    # The job installs Chromium and uv only in this case.
    release_only = "if: startsWith(github.head_ref, 'release/')"
    assert workflow.count(release_only) == 2
    assert "playwright install" in workflow and "astral-sh/setup-uv@" in workflow.split("  ui:", 1)[1]
