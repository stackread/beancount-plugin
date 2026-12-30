"""The pages of the built docs site: addresses, anchors and the link "Edit this page"."""

from __future__ import annotations

import re

from built_site import ROOT, address
from test_docs import anchors

EDIT = "https://github.com/stackread/beancount-plugin/edit/main/"


def test_each_page_of_docs_has_its_address_and_no_other_page_exists(site) -> None:
    assert address("reference/commands/assess.md") == "reference/commands/assess/"
    assert site.addresses() == {address(page) for page in site.pages()}


def _ids(html: str) -> set[str]:
    return set(re.findall(r'\bid="([^"]+)"', html))


def test_each_page_has_the_anchors_of_github(site) -> None:
    missing = {page: sorted(anchors(site.docs / page) - _ids(site.html(page))) for page in site.pages()}
    assert {page: ids for page, ids in missing.items() if ids} == {}


def test_each_link_edit_this_page_names_its_file(site) -> None:
    for page in site.pages():
        links = re.findall(rf'href="{re.escape(EDIT)}([^"]*)"', site.html(page))
        assert links == [f"docs/{page}"], page
        assert (ROOT / links[0]).is_file()
