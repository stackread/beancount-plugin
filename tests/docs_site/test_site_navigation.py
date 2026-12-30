"""The navigation of the docs site: docs-site/navigation.json, and the bar at the top."""

from __future__ import annotations

import json

from built_site import SOURCE


def _page_ids(items: list) -> list[str]:
    """The pages of the navigation in their order. An item is an id, a page or a category."""
    ids: list[str] = []
    for item in items:
        if isinstance(item, str):
            ids.append(item)
        elif item["type"] == "category":
            ids += _page_ids(item["items"])
        else:
            ids.append(item["id"])
    return ids


def test_each_page_of_docs_is_in_the_navigation_and_each_entry_names_a_page(site) -> None:
    navigation = json.loads((SOURCE / "navigation.json").read_text(encoding="utf-8"))
    entries = [f"{name}.md" for name in _page_ids(navigation["docs"])]
    pages = set(site.pages())
    assert pages - set(entries) == set(), "Add each page of docs/ to docs-site/navigation.json"
    assert set(entries) - pages == set(), "Remove each entry of docs-site/navigation.json that names no page"
    assert len(entries) == len(set(entries)), "Name each page once in docs-site/navigation.json"


def test_no_page_shows_a_logo_or_a_version_switcher(site) -> None:
    for page in site.pages():
        html = site.html(page)
        header = html[html.index("<nav"):html.index("</nav>")]
        assert "Beancount plugin" in header, page
        assert "eui_logo" not in html and "navbar__logo" not in html and "euiNavbarLogo" not in html, page
        assert "version" not in header.lower(), page
