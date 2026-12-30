"""The description of each page: the text that a search engine shows below the title."""

from __future__ import annotations

import html
import re

from built_site import Site, build_small_site

HEADING = re.compile(r"^#{1,6} +(.+?)\s*$", re.MULTILINE)


def _description(site: Site, page: str) -> str | None:
    found = re.search(r'<meta[^>]*\bname="description"[^>]*\bcontent="([^"]*)"', site.html(page))
    return html.unescape(found[1]) if found else None


def test_each_page_has_a_description_of_its_own(site) -> None:
    descriptions = {page: _description(site, page) for page in site.pages()}
    assert [page for page, text in descriptions.items() if not text] == []
    assert len(set(descriptions.values())) == len(descriptions), descriptions


def test_no_description_is_only_a_heading(site) -> None:
    for page in site.pages():
        headings = HEADING.findall((site.docs / page).read_text(encoding="utf-8"))
        # The description is text without Markdown, so compare without the marks of code.
        assert _description(site, page) not in {heading.replace("`", "") for heading in headings}, page


def test_the_description_is_the_first_paragraph_in_whole_sentences(tmp_path) -> None:
    long = "This sentence of the page has a length of about ninety characters, so two of them fit in."
    small = build_small_site(tmp_path, {
        # The first text is a heading, and the paragraph has two lines, a link and code.
        "README.md": ("# /beancount:status\n\n## What it does\n\n`/beancount:status` shows the *net worth*\n"
                      "of the [book](long.md) in `main.beancount`.\n\nMore text.\n"),
        "long.md": f"# Long\n\n- A list item.\n\n{long} Short one. {long}\n",
    })
    assert small.returncode == 0, small.output
    assert _description(small, "README.md") == (
        "/beancount:status shows the net worth of the book in main.beancount.")
    assert _description(small, "long.md") == f"{long} Short one."
