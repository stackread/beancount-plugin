"""Adversarial tests for tools/check_diagrams.py: the size of the diagrams (spec #598, P5).

A diagram has a canvas of at most 880 px, or 680 px for a page of docs/. Each text has at least
13 px. The PNG has 2 pixels for each px of the canvas. Each case that must fail and passes, or
must pass and fails, fails here.
"""

from __future__ import annotations

import importlib.util
import struct
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "tools" / "check_diagrams.py"
STYLE = ROOT / "dev" / "diagram-style.md"
_spec = importlib.util.spec_from_file_location("check_diagrams", SCRIPT)
checker = importlib.util.module_from_spec(_spec)
assert _spec.loader is not None
sys.modules["check_diagrams"] = checker
_spec.loader.exec_module(checker)

# Ticket #619 switches the check on for the real diagrams: write checker.real_sources() here.
REAL_DIAGRAMS: list[Path] = []

USER_DOCS = '<meta name="diagram-png" content="../docs/images/way.png">'


def diagram(body: str = "", *, width: int = 880, height: int = 484, css: str = "", head: str = "",
            svg: str | None = None) -> str:
    size = svg or f'width="{width}" height="{height}" viewBox="0 0 {width} {height}"'
    return (f'<!doctype html><html lang="en"><head>{head}<style>.n{{font:600 16px Inter,sans-serif}}{css}</style>'
            f'</head><body><svg xmlns="http://www.w3.org/2000/svg" {size}>'
            f'<text class="n" x="8" y="20">Name</text>{body}</svg></body></html>')


def png(width: int, height: int) -> bytes:
    return b"\x89PNG\r\n\x1a\n" + struct.pack(">I4sII", 13, b"IHDR", width, height) + b"\x08\x06\x00\x00\x00"


def problems(source: str, size: tuple[int, int] = (1760, 968)) -> list[str]:
    return checker.problems(source, size)


def test_real_diagrams_have_the_correct_size() -> None:
    found = {p.name: checker.check_file(p) for p in REAL_DIAGRAMS}
    assert not any(found.values()), {name: lines for name, lines in found.items() if lines}


# --- The canvas ----------------------------------------------------------------------------------


def test_a_diagram_at_the_limits_passes() -> None:
    source = diagram('<text font-size="13">a</text><text style="font-size: 13px">b</text>', css=".s{font-size:13px}")
    assert problems(source) == []


def test_a_canvas_wider_than_the_page_fails() -> None:
    found = problems(diagram(width=884), (1768, 968))
    assert len(found) == 1 and "884 px" in found[0] and "880 px" in found[0]


def test_a_diagram_of_the_user_docs_has_the_lower_limit() -> None:
    assert problems(diagram(width=680, head=USER_DOCS), (1360, 968)) == []
    found = problems(diagram(width=684, head=USER_DOCS), (1368, 968))
    assert len(found) == 1 and "680 px" in found[0]


@pytest.mark.parametrize("svg", [
    'viewBox="0 0 880 484"',
    'width="100%" height="484" viewBox="0 0 880 484"',
    'width="880" height="484"',
    'width="880" height="484" viewBox="0 0 1760 968"',
])
def test_a_canvas_that_can_scale_its_text_fails(svg: str) -> None:
    found = problems(diagram(svg=svg))
    assert len(found) == 1 and "viewBox" in found[0]


@pytest.mark.parametrize("body", [
    '<g transform="translate(8 8) scale(0.5)"><text font-size="16">a</text></g>',
    '<g transform="matrix(0.5 0 0 0.5 0 0)"><text font-size="16">a</text></g>',
    '<g style="transform: scale(.5)"><text font-size="16">a</text></g>',
])
def test_a_scaled_group_fails(body: str) -> None:
    found = problems(diagram(body))
    assert len(found) == 1 and "scale" in found[0]


def test_a_moved_or_turned_group_passes() -> None:
    assert problems(diagram('<g transform="translate(8 8) rotate(90)"><text font-size="16">a</text></g>')) == []


@pytest.mark.parametrize("source", ["<!doctype html><p>No picture</p>", diagram("<svg></svg>")])
def test_a_source_needs_exactly_one_svg(source: str) -> None:
    found = problems(source)
    assert len(found) == 1 and "one <svg>" in found[0]


# --- The text ------------------------------------------------------------------------------------


@pytest.mark.parametrize(("body", "css"), [
    ('<text font-size="12.9">a</text>', ""),
    ('<text><tspan font-size="9px">a</tspan></text>', ""),
    ('<text style="fill:red;font-size:12px">a</text>', ""),
    ('<text style="font: 400 12px Inter">a</text>', ""),
    ('<text class="s">a</text>', ".s{fill:red;font-size:12px}"),
    ('<text class="s">a</text>', ".s { FONT-SIZE : 12px !important }"),
    ('<text class="s">a</text>', ".s{font:12px/1.4 Inter,sans-serif}"),
    ('<text class="s">a</text>', ".s{font:italic 500 .5px Inter}"),
    ('<text class="s">a</text>', "@media screen{.s{font:500 12px Inter}}"),
])
def test_a_text_below_13_px_fails(body: str, css: str) -> None:
    found = problems(diagram(body, css=css))
    assert len(found) == 1 and "13 px" in found[0], found


@pytest.mark.parametrize("value", ["font-size:.8em", "font-size:80%", "font-size:small", "font-size:10pt",
                                   "font-size:var(--small)", "font:500 1rem Inter", "font:500 var(--s) Inter",
                                   "font:500 clamp(16px,1vw,20px) Inter", "font:caption", "font-size:16"])
def test_a_size_that_is_not_in_px_fails(value: str) -> None:
    found = problems(diagram(css=f".s{{{value}}}"))
    assert len(found) == 1 and "in px" in found[0], found


@pytest.mark.parametrize("css", [
    "/* .s{font-size:9px} */",
    ".s{font:inherit;font-size:inherit}",
    ".s{--font-size:9px;font-family:'Roboto Mono',monospace;font-weight:500}",
    ".s{font:600 16px/20px 'Inter 4px',sans-serif}",
    ".s{stroke-width:1.2px;letter-spacing:1px}",
])
def test_other_values_are_no_text_size(css: str) -> None:
    assert problems(diagram(css=css)) == []


# --- The PNG -------------------------------------------------------------------------------------


@pytest.mark.parametrize("size", [(880, 484), (1760, 966), (2640, 1452)])
def test_a_png_without_2_pixels_for_each_px_fails(size: tuple[int, int]) -> None:
    found = problems(diagram(), size)
    assert len(found) == 1 and "1760 × 968" in found[0] and "render_diagram" in found[0]


def test_a_missing_png_fails(tmp_path: Path) -> None:
    source = tmp_path / "way.html"
    source.write_text(diagram(), encoding="utf-8")
    assert checker.check_file(source) == [f"The PNG is missing: {tmp_path / 'way.png'}. Run: "
                                          f"node tools/render_diagram.mjs {source}"]
    (tmp_path / "way.png").write_bytes(png(1760, 968))
    assert checker.check_file(source) == []


def test_a_file_that_is_no_png_fails(tmp_path: Path) -> None:
    source = tmp_path / "way.html"
    source.write_text(diagram(), encoding="utf-8")
    (tmp_path / "way.png").write_text("no picture", encoding="utf-8")
    found = checker.check_file(source)
    assert len(found) == 1 and "is no PNG" in found[0]


def test_the_meta_line_names_the_png() -> None:
    source = ROOT / "dev" / "way.html"
    assert checker.png_path(source, diagram()) == ROOT / "dev" / "way.png"
    assert checker.png_path(source, diagram(head=USER_DOCS)) == ROOT / "docs" / "images" / "way.png"
    named = diagram(head='<meta name="diagram-png" content="way-v4.png">')
    assert checker.png_path(source, named) == ROOT / "dev" / "way-v4.png"


@pytest.mark.parametrize("content", ["../../way.png", "/tmp/way.png", "../docs/way.png", "way.svg", ""])
def test_the_meta_line_names_only_a_png_of_the_two_folders(tmp_path: Path, content: str) -> None:
    source = tmp_path / "way.html"
    source.write_text(diagram(head=f'<meta name="diagram-png" content="{content}">'), encoding="utf-8")
    found = checker.check_file(source)
    assert len(found) == 1 and "diagram-png" in found[0]


# --- The command and the style file --------------------------------------------------------------


def test_the_command_lists_each_problem(tmp_path: Path) -> None:
    source = tmp_path / "way.html"
    source.write_text(diagram('<text font-size="9">a</text>', width=1200), encoding="utf-8")
    result = subprocess.run([sys.executable, str(SCRIPT), str(source)], capture_output=True, text=True, timeout=30)
    assert result.returncode == 1
    assert "1200 px" in result.stdout and "9 px" in result.stdout and "PNG is missing" in result.stdout


def test_real_sources_finds_the_diagrams_of_dev() -> None:
    names = {p.name for p in checker.real_sources()}
    assert {"architecture.html", "sandcastle-flow.html"} <= names


def test_the_style_file_has_the_limits_of_the_check() -> None:
    text = STYLE.read_text(encoding="utf-8")
    for limit in (checker.WIDTH_DEVELOPER, checker.WIDTH_USER):
        assert f"At most {limit} px" in text, f"dev/diagram-style.md must give the width {limit} px of the check."
    assert f"at least {checker.SMALLEST_TEXT} px" in text, "dev/diagram-style.md must give the smallest text size."
