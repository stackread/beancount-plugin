"""Adversarial tests for tools/app_pictures.mjs: the pictures of the app for the docs (spec #598).

Each test runs a copy of the script in a temporary tree with a small made-up page build. So no test
writes into the repository or puts a file at the place of a real local book.

The tests that make a picture need Node, uv, and Playwright with its Chromium in ui (dev/README.md,
section "Tests"). Without them, pytest skips these tests.
"""
from __future__ import annotations

import os
import re
import shutil
import struct
import subprocess
from pathlib import Path

import pytest

from test_check_page_run import REAL_HOME, needs_browser
from test_ui_look import BROWSERS, ROOT

TOOLS = ("app_pictures.mjs", "chromium.mjs", "page_build.mjs", "page_server.mjs", "page_run_server.py")

INDEX = """<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Haushaltsbuch</title>
<link rel="icon" href="data:,"></head><body><h1>Seite</h1><p id="text"></p>
<script type="module" src="/assets/index.js"></script>
</body></html>"""
SCRIPT = "document.querySelector('#text').textContent = new Date().toISOString() + TEXT;"


@pytest.fixture
def tree(tmp_path) -> Path:
    """A repository with the script, its imports, the plugin and the packages of ui."""
    root = tmp_path / "repo"
    (root / "tools").mkdir(parents=True)
    for name in TOOLS:
        shutil.copy(ROOT / "tools" / name, root / "tools" / name)
    (root / "plugin").symlink_to(ROOT / "plugin")
    (root / "ui" / "src" / "data").mkdir(parents=True)
    if (ROOT / "ui" / "node_modules").is_dir():
        (root / "ui" / "node_modules").symlink_to(ROOT / "ui" / "node_modules")
    return root


def pictures(root: Path, *entries: str) -> None:
    """Replace the list PICTURES of the copy."""
    script = root / "tools" / "app_pictures.mjs"
    code, count = re.subn(r"const PICTURES = \[.*?\n\];", lambda _: f"const PICTURES = [{', '.join(entries)}];",
                          script.read_text(encoding="utf-8"), flags=re.DOTALL)
    assert count == 1
    script.write_text(code, encoding="utf-8")


def built(root: Path, text: str = "''") -> str:
    folder = root / "built"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(INDEX, encoding="utf-8")
    (folder / "assets" / "index.js").write_text(SCRIPT.replace("TEXT", text), encoding="utf-8")
    return str(folder)


def run(root: Path, *arguments: str) -> subprocess.CompletedProcess:
    if not shutil.which("node"):
        pytest.skip("needs Node.js")
    return subprocess.run(
        ["node", str(root / "tools" / "app_pictures.mjs"), *arguments], capture_output=True, text=True,
        timeout=300, env={**os.environ, "HOME": REAL_HOME, "PLAYWRIGHT_BROWSERS_PATH": BROWSERS})


def png_size(file: Path) -> tuple[int, int]:
    return struct.unpack(">II", file.read_bytes()[16:24])


A = "{ name: 'a', hash: '#a', viewport: { width: 400, height: 300 } }"
B = "{ name: 'b', hash: '#b', viewport: { width: 400, height: 300 }, crop: 'h1' }"


def test_the_script_stops_when_the_export_of_a_local_book_exists(tree):
    (tree / "ui" / "src" / "data" / "local.json").write_text("{}", encoding="utf-8")
    result = run(tree)
    assert result.returncode == 1
    assert "local.json exists" in result.stderr and "made no picture" in result.stderr
    # It stops before the build, also with a build that exists.
    assert "Build of the page" not in result.stdout
    assert run(tree, "--built", built(tree)).returncode == 1
    assert not (tree / "docs").exists()


def test_the_script_refuses_an_unknown_name_and_an_unknown_flag(tree):
    unknown = run(tree, "nothing")
    assert unknown.returncode == 2 and 'No picture has the name "nothing"' in unknown.stderr
    assert "app-yearly-report" in unknown.stderr
    assert run(tree, "--help").returncode == 2
    assert run(tree, "--out").returncode == 2


@needs_browser
def test_the_script_makes_each_picture_with_2_pixels_for_each_px(tree):
    pictures(tree, A, B)
    page = built(tree)
    out = tree / "trial"
    result = run(tree, "--built", page, "--out", str(out))
    assert result.returncode == 0, result.stdout + result.stderr
    assert png_size(out / "a.png") == (800, 600)
    assert png_size(out / "b.png")[1] < 600  # only the element of `crop`
    assert not (tree / "docs").exists()
    # A second run gives the same picture: the page shows the time of the browser.
    first = (out / "a.png").read_bytes()
    assert run(tree, "a", "--built", page, "--out", str(out)).returncode == 0
    assert (out / "a.png").read_bytes() == first


@needs_browser
@pytest.mark.parametrize("text, what", [
    ("' /Users/muster/buch'", "a path of this computer"),
    ("' C:\\\\Users\\\\muster'", "a path of this computer"),
    ("console.error('kaputt')", "has an error: kaputt"),
])
def test_the_script_writes_no_picture_of_a_page_with_a_path_or_an_error(tree, text, what):
    pictures(tree, A)
    result = run(tree, "--built", built(tree, text), "--out", str(tree / "trial"))
    assert result.returncode == 1
    assert what in result.stderr
    assert not (tree / "trial").exists()


@needs_browser
def test_the_path_of_the_temporary_home_is_neutral_in_a_picture(tree):
    """The real page "Allgemein" shows the location of the book: the shipped page has it too."""
    entry = ("{ name: 'a', hash: '#einstellungen/allgemein', viewport: { width: 768, height: 900 }, steps: async (page) => {"
             " console.log(`BEFORE ${await page.locator('main').innerText()}`); } }")
    pictures(tree, entry)
    shipped = str(ROOT / "plugin" / "mcp" / "beancount_mcp" / "webui")
    result = run(tree, "--built", shipped, "--out", str(tree / "trial"))
    # The page shows the full path before the script replaces it. No text of the picture has it:
    # else the script stops with "a path of this computer" or with the temporary folder.
    assert "/home/.beancount/testbuch" in result.stdout, result.stdout + result.stderr
    assert result.returncode == 0, result.stdout + result.stderr
    assert (tree / "trial" / "a.png").is_file()
