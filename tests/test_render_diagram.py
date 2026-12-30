"""Adversarial tests for tools/render_diagram.mjs: the PNG of a diagram (spec #598).

The tests need Node, and the packages of ui with Playwright and its Chromium (dev/README.md, section
"Tests"). Without them, pytest skips the tests that open a page.
"""

from __future__ import annotations

import shutil
import socket
import subprocess
from pathlib import Path

import pytest

from test_check_diagrams import checker, diagram
from test_ui_look import _START_ERROR, BROWSERS

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "tools" / "render_diagram.mjs"
FONTS = ROOT / "ui" / "node_modules" / "@fontsource"

pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="needs Node.js")
needs_page = pytest.mark.skipif(
    _START_ERROR is not None or not FONTS.is_dir(),
    reason=f"The packages of ui are missing or Chromium does not start: {_START_ERROR} (dev/README.md, \"Tests\")")


@pytest.fixture(autouse=True)
def _real_browsers(monkeypatch):
    monkeypatch.setenv("PLAYWRIGHT_BROWSERS_PATH", BROWSERS)


def render(source: Path, *arguments: object) -> subprocess.CompletedProcess:
    return subprocess.run(["node", str(SCRIPT), str(source), *map(str, arguments)],
                          cwd=ROOT, capture_output=True, text=True, timeout=120)


def write(folder: Path, text: str) -> Path:
    source = folder / "way.html"
    source.write_text(text, encoding="utf-8")
    return source


@needs_page
def test_the_png_has_2_pixels_for_each_px_of_the_canvas(tmp_path: Path) -> None:
    mono = """<text y="60" font-size="13" font-family="'Roboto Mono',monospace">bean-check 1.234,56 €</text>
        <text y="80" font-size="13" font-family="Inter">„Jänner“ → − ≤</text>"""
    # The margin of the page and the text outside the picture are not in the PNG.
    source = write(tmp_path, diagram(mono).replace("<body>", "<body><h1>Title</h1>"))
    result = render(source)
    assert result.returncode == 0, result.stderr
    assert checker.png_pixels((tmp_path / "way.png").read_bytes()) == (1760, 968)
    assert checker.check_file(source) == []


@needs_page
def test_the_meta_line_and_the_argument_name_the_png(tmp_path: Path) -> None:
    (tmp_path / "dev").mkdir()
    source = write(tmp_path / "dev", diagram(
        width=680, height=200, head='<meta name="diagram-png" content="../docs/images/way.png">'))
    assert render(source).returncode == 0
    assert checker.png_pixels((tmp_path / "docs" / "images" / "way.png").read_bytes()) == (1360, 400)
    assert checker.check_file(source) == []
    assert render(source, tmp_path / "preview.png").returncode == 0
    assert (tmp_path / "preview.png").is_file() and not (tmp_path / "dev" / "way.png").exists()


def test_without_inter_the_command_fails(tmp_path: Path) -> None:
    """An Inter that is installed on the computer does not count: it can be a different version."""
    source = write(tmp_path, diagram())
    result = render(source, "--fonts", tmp_path)
    assert result.returncode == 2
    assert "Inter is not loaded" in result.stderr and "npm ci" in result.stderr
    assert not (tmp_path / "way.png").exists()


@needs_page
@pytest.mark.parametrize("text", [
    '<text y="60" font-size="13" font-family="Georgia,serif">Other font</text>',
    '<text y="60" font-size="13">No font</text>',
    '<text y="60" font-size="13" font-family="Inter">Other 漢 font</text>',
    '<text y="60" font-size="13" font-family="Inter">A <tspan font-family="serif">part</tspan></text>',
])
def test_a_text_in_a_different_font_fails(tmp_path: Path, text: str) -> None:
    source = write(tmp_path, diagram(text))
    result = render(source)
    assert result.returncode == 1, result.stdout
    assert "do not use Inter" in result.stderr and '"Name"' not in result.stderr
    assert not (tmp_path / "way.png").exists()


@needs_page
@pytest.mark.parametrize(("source", "message"), [
    ("<!doctype html><p>No picture</p>", "exactly one <svg>"),
    (diagram(css="svg{width:100%}"), "Remove the CSS"),
    (diagram(head='<meta name="diagram-png" content="../../way.png">'), "diagram-png"),
])
def test_a_source_that_does_not_fit_fails(tmp_path: Path, source: str, message: str) -> None:
    result = render(write(tmp_path, source))
    assert result.returncode == 1 and message in result.stderr
    assert not list(tmp_path.rglob("*.png"))


@needs_page
@pytest.mark.parametrize("head", [
    '<img src="http://127.0.0.1:PORT/a.png">',
    '<link rel="preconnect" href="http://127.0.0.1:PORT">',
    '<meta http-equiv="refresh" content="0;url=http://127.0.0.1:PORT/">',
    "<script>new WebSocket('ws://127.0.0.1:PORT/')</script>",
    "<script>fetch('http://127.0.0.1:PORT/', {mode: 'no-cors'})</script>",
])
def test_the_source_does_not_reach_the_network(tmp_path: Path, head: str) -> None:
    """A server on this computer stands for the network: it gets no connection."""
    with socket.create_server(("127.0.0.1", 0)) as server:
        port = str(server.getsockname()[1])
        render(write(tmp_path, diagram(head=head.replace("PORT", port))))
        server.settimeout(0.2)
        with pytest.raises(TimeoutError):
            server.accept()


@needs_page
def test_the_javascript_of_the_source_does_not_run(tmp_path: Path) -> None:
    script = "<script>addEventListener('load', () => document.querySelector('svg').remove())</script>"
    result = render(write(tmp_path, diagram(head=script)))
    assert result.returncode == 0, result.stderr


def test_usage_error() -> None:
    assert subprocess.run(["node", str(SCRIPT)], cwd=ROOT, capture_output=True, timeout=30).returncode == 2
