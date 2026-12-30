"""The look of the built docs site: tables, and a browser that runs no JavaScript.

The server writes the names of the EUI styles into the class of an element, for example
"euiTable-auto-uncompressed-hasBackground-desktop". The tests read these names.
"""

from __future__ import annotations

import html as html_module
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


def _text(html: str) -> str:
    return " ".join(html_module.unescape(re.sub(r"<[^>]+>", "", html)).split())


def test_each_page_shows_its_text_without_javascript(site) -> None:
    for page in site.pages():
        html = site.html(page)
        # The theme hides this element until its scripts run. The rule must reach the same element.
        assert '<div id="__docusaurus"><div style="display:none"' in html, page
        head = html[:html.index("</head>")]
        rule = r"<noscript><style>#__docusaurus ?> ?div\[style\] ?\{display: ?flex ?!important;?\}</style></noscript>"
        assert re.search(rule, head), page
        article = _text(html[html.index("<article"):html.index("</article>")])
        markdown = (site.docs / page).read_text(encoding="utf-8")
        lines = [" ".join(line.split()) for line in markdown.splitlines()]
        # These lines look the same on the page: they have no sign that Markdown removes.
        plain = [line for line in lines if re.fullmatch(r"[A-Z][^`*_\[\]<>|#\\]+", line)]
        assert plain, f"{page}: the test found no line without Markdown signs"
        assert [line for line in plain if line not in article] == [], page
