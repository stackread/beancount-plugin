#!/usr/bin/env python3
"""Check the size of the diagrams: can a reader read each text without zoom? (spec #598, P5)

Usage, from the root directory of the repository:

    python3 tools/check_diagrams.py                 check each diagram: dev/*.html
    python3 tools/check_diagrams.py dev/<name>.html check only these diagrams

The rules (dev/diagram-style.md):

- The canvas is at most 880 px wide, or 680 px when the picture is for a page of docs/.
- The source has one <svg>. Its width, its height and its viewBox agree, and no group has a scale.
  So 1 px in the source is 1 px in the picture.
- Each text has at least 13 px. The check reads the attribute font-size, and font-size and the
  short form font: in a style attribute and in a <style> element. It reads each declared size, also
  of a class that no text uses. A size in a unit other than px fails.
- The PNG has 2 pixels for each px of the canvas (tools/render_diagram.mjs writes it).

The PNG has the name of the source and is beside it. This line in the source names a different one:

    <meta name="diagram-png" content="../docs/images/<name>.png">

A diagram with a PNG in docs/images/ is a diagram of the user docs. The check uses only the Python
standard library. Exit code 0: no problem. 1: a problem.
"""

from __future__ import annotations

import re
import struct
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

WIDTH_DEVELOPER = 880
WIDTH_USER = 680
SMALLEST_TEXT = 13
PIXELS = 2

USER_IMAGES = "../docs/images/"
# tools/render_diagram.mjs has the same expression.
PNG_NAME = re.compile(r"(?:\.\./docs/images/)?[A-Za-z0-9][A-Za-z0-9_-]*\.png")
NUMBER = r"\d*\.?\d+"
COMMENT = re.compile(r"/\*.*?\*/", re.S)
DECLARATION = re.compile(r"(?<![\w-])(font-size|font)\s*:\s*([^;{}]+)", re.I)
CSS_SCALE = re.compile(r"(?<![\w-])(?:scale|zoom)\s*:|(?:scale\w*|matrix\w*)\s*\(", re.I)
GLOBAL_VALUES = {"inherit", "initial", "unset", "revert", "revert-layer"}


class _Source(HTMLParser):
    """The parts of a source that set the size of the canvas and of the text."""

    def __init__(self) -> None:
        super().__init__()
        self.svgs: list[dict[str, str]] = []
        self.png: str | None = None
        self.sizes: list[str] = []  # values of the attribute font-size
        self.css: list[str] = []
        self.transforms: list[str] = []
        self._in_style = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = {name: value or "" for name, value in attrs}
        if tag == "svg":
            self.svgs.append(values)
        if tag == "meta" and values.get("name") == "diagram-png":
            self.png = values.get("content", "")
        if "font-size" in values:
            self.sizes.append(values["font-size"])
        if "style" in values:
            self.css.append(values["style"])
        if "transform" in values:
            self.transforms.append(values["transform"])
        self._in_style = tag == "style"

    def handle_endtag(self, tag: str) -> None:
        if tag == "style":
            self._in_style = False

    def handle_data(self, data: str) -> None:
        if self._in_style:
            self.css.append(data)


def _read(html: str) -> _Source:
    source = _Source()
    source.feed(html)
    source.close()
    return source


def _canvas(svg: dict[str, str]) -> tuple[int, int] | None:
    """Width and height of the canvas in px, or None when the picture can have a different scale."""
    width, height = (re.fullmatch(r"(\d+)(?:px)?", svg.get(name, "")) for name in ("width", "height"))
    if not width or not height:
        return None
    size = int(width.group(1)), int(height.group(1))
    view_box = re.split(r"[\s,]+", svg.get("viewbox", "").strip())  # HTMLParser writes names in lower case
    return size if view_box == ["0", "0", str(size[0]), str(size[1])] else None


def _css_size(name: str, value: str) -> float | str | None:
    """The size of a font-size or font declaration: px, the value when it is not in px, None for none."""
    value = re.sub(r"!\s*important\s*$", "", value.strip(), flags=re.I).strip()
    if value.lower() in GLOBAL_VALUES:
        return None
    if name.lower() == "font":
        # The size is the first length. The words before it are the style and the weight. The
        # families after it can hold a number too: 'Inter 4px'.
        if "(" in value:
            return value
        length = re.search(rf"(?<!\S)({NUMBER}[a-z%]+)(?=\s|/|$)", re.split(r"['\",]", value)[0], re.I)
        if not length:
            return value
        size = length.group(1)
    else:
        size = value
    px = re.fullmatch(rf"({NUMBER})px", size, re.I)
    return float(px.group(1)) if px else value


def _text_sizes(source: _Source) -> list[float | str]:
    sizes: list[float | str] = []
    for value in source.sizes:
        px = re.fullmatch(rf"({NUMBER})(?:px)?", value.strip(), re.I)
        sizes.append(float(px.group(1)) if px else value)
    for css in source.css:
        for name, value in DECLARATION.findall(COMMENT.sub("", css)):
            size = _css_size(name, value)
            if size is not None:
                sizes.append(size)
    return sizes


def problems(html: str, png_size: tuple[int, int] | None) -> list[str]:
    """The problems of one diagram: its HTML source and the pixels of its PNG (None: do not check it)."""
    source = _read(html)
    if len(source.svgs) != 1:
        return [f"The source needs exactly one <svg>. It has {len(source.svgs)}."]
    found = []
    canvas = _canvas(source.svgs[0])
    if canvas is None:
        found.append('The <svg> needs a width and a height in px, and the viewBox "0 0 <width> <height>" with the '
                     "same numbers.")
    else:
        user_docs = (source.png or "").startswith(USER_IMAGES)
        limit = WIDTH_USER if user_docs else WIDTH_DEVELOPER
        if canvas[0] > limit:
            found.append(f"The canvas is {canvas[0]} px wide. The limit for the {'user' if user_docs else 'developer'} "
                         f"docs is {limit} px. Make two diagrams, not a smaller text.")
        expected = canvas[0] * PIXELS, canvas[1] * PIXELS
        if png_size is not None and png_size != expected:
            found.append(f"The PNG has {png_size[0]} × {png_size[1]} pixels. It needs {expected[0]} × {expected[1]}. "
                         "Write it again with tools/render_diagram.mjs.")
    css = [COMMENT.sub("", text) for text in source.css]
    if any(CSS_SCALE.search(text) for text in [*source.transforms, *css]):
        found.append("A transform has a scale. Remove it: the text gets a different size in the picture.")
    for size in dict.fromkeys(_text_sizes(source)):
        if isinstance(size, str):
            found.append(f'The text size "{size}" is not readable for the check. Write it in px.')
        elif size < SMALLEST_TEXT:
            found.append(f"A text has {size:g} px. The smallest size is {SMALLEST_TEXT} px.")
    return found


def png_path(path: Path, html: str) -> Path | None:
    """The PNG of a source, or None when the line diagram-png names no allowed file."""
    name = _read(html).png
    if name is None:
        return path.with_suffix(".png")
    if not PNG_NAME.fullmatch(name):
        return None
    if name.startswith(USER_IMAGES):
        return path.parent.parent / "docs" / "images" / name.removeprefix(USER_IMAGES)
    return path.parent / name


def png_pixels(data: bytes) -> tuple[int, int] | None:
    """Width and height from the first chunk of a PNG, or None when the data is no PNG."""
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        return None
    return struct.unpack(">II", data[16:24])


def check_file(path: Path) -> list[str]:
    html = path.read_text(encoding="utf-8")
    png = png_path(path, html)
    if png is None:
        return [*problems(html, None), 'The line diagram-png must name "<name>.png" or "../docs/images/<name>.png".']
    if not png.is_file():
        return [*problems(html, None), f"The PNG is missing: {png}. Run: node tools/render_diagram.mjs {path}"]
    pixels = png_pixels(png.read_bytes())
    if pixels is None:
        return [*problems(html, None), f"{png} is no PNG."]
    return problems(html, pixels)


def real_sources() -> list[Path]:
    """The source of each diagram of the repository, for the developer docs and for the user docs."""
    return sorted((ROOT / "dev").glob("*.html"))


def main(arguments: list[str]) -> int:
    failed = 0
    paths = [Path(a) for a in arguments] or real_sources()
    for path in paths:
        for line in check_file(path):
            failed += 1
            print(f"{path}: {line}")
    print(f"{len(paths)} diagrams, {failed} problems.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
