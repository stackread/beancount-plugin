"""The look of the built docs site: tables.

The server writes the names of the EUI styles into the class of an element, for example
"euiTable-auto-uncompressed-hasBackground-desktop". The tests read these names.
"""

from __future__ import annotations

import re


def _classes(html: str, tag: str) -> list[str]:
    return re.findall(rf'<{tag}\b[^>]*\bclass="([^"]*\beuiTable[^"]*)"', html)


def test_each_table_has_the_styles_for_a_computer_and_scrolls_sideways(site) -> None:
    with_table = [page for page in site.pages() if "<table" in site.html(page)]
    assert "reference/mcp-tools.md" in with_table
    for page in with_table:
        html = site.html(page)
        for tag in ("table", "tr", "td"):
            classes = _classes(html, tag)
            assert classes, f"{page}: no {tag} of EUI"
            # The styles "mobile" have no cell padding and no lines at the width of a computer.
            assert [c for c in classes if "mobile" in c] == [], f"{page}: {tag}"
        assert all("euiTableScrollableInline" in c for c in _classes(html, "table")), page
