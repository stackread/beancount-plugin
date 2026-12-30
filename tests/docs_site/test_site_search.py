"""The search of the docs site: the field on each page and the index that the browser loads."""

from __future__ import annotations

import json
import re

from built_site import address

BASE = "/beancount-plugin/"


def test_each_page_has_the_search_field(site) -> None:
    for page in site.pages():
        assert re.search(r'<input[^>]*type="search"', site.html(page)), page


def test_the_search_index_has_each_page(site) -> None:
    # The browser loads the file with a number in its name. The build writes a copy without it.
    [index] = site.built.glob("search-doc-*.json")
    entries = json.loads(index.read_text(encoding="utf-8"))["searchDocs"]
    pages = {entry["url"].partition("#")[0] for entry in entries}
    assert pages == {BASE + address(page) for page in site.pages()}
    # The site has one version. A name of a version ("Next") below each result says nothing to the user.
    assert {entry.get("version") for entry in entries} == {None}
