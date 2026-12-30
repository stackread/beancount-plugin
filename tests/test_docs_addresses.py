"""The check of the published addresses in tools/docs_addresses.py, with small made-up sites.

tests/docs_site/test_site_addresses.py runs the same check on the built docs site.
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("docs_addresses", ROOT / "tools" / "docs_addresses.py")
docs_addresses = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(docs_addresses)

LISTED = {"/": {"home"}, "/learn/": {"learn", "the-book"}}


def test_each_address_that_still_works_passes() -> None:
    assert docs_addresses.lost(LISTED, {**LISTED, "/new/": {"new"}}, {}) == []


def test_a_page_that_goes_away_needs_a_redirect() -> None:
    site = {"/": {"home"}, "/how-it-works/": {"learn", "the-book"}}
    [problem] = docs_addresses.lost(LISTED, site, {})
    assert "The page /learn/ is gone" in problem and "redirects.json" in problem
    assert docs_addresses.lost(LISTED, site, {"/learn/": "/how-it-works/"}) == []


def test_an_anchor_that_goes_away_needs_an_alias() -> None:
    [problem] = docs_addresses.lost(LISTED, {**LISTED, "/learn/": {"learn", "your-book"}}, {})
    assert "The anchor /learn/#the-book is gone" in problem
    assert '<a id="the-book"></a>' in problem and "docs/learn.md" in problem


def test_the_new_page_of_a_redirect_needs_the_anchors_of_the_old_page() -> None:
    site = {"/": {"home", "learn"}}
    [problem] = docs_addresses.lost(LISTED, site, {"/learn/": "/"})
    assert "/learn/#the-book is gone" in problem and "docs/README.md" in problem


@pytest.mark.parametrize("target", ["/gone/", "/#home", "https://example.com/"])
def test_a_redirect_goes_to_a_page_and_has_no_anchor(target: str) -> None:
    [problem] = docs_addresses.lost(LISTED, {"/": {"home"}}, {"/learn/": target})
    assert f"goes to {target}. This is not the address of a page" in problem


def test_a_new_page_and_a_new_anchor_must_be_in_the_list() -> None:
    site = {"/": {"home", "more"}, "/learn/": LISTED["/learn/"], "/new/": {"new"}}
    assert docs_addresses.unlisted(LISTED, site) == ["/#more", "/new/", "/new/#new"]


def test_a_release_adds_headings_to_the_changelog_without_a_new_list() -> None:
    listed = {"/changelog/": {"053---2026-12-30"}}
    released = {"/changelog/": {"053---2026-12-30", "054---2026-12-31"}}
    assert docs_addresses.unlisted(listed, released) == []
    # An old heading of the changelog stays.
    assert len(docs_addresses.lost(released, listed, {})) == 1


def _built_site(folder: Path, pages: dict[str, str], redirects: dict[str, str]) -> Path:
    for page, html in pages.items():
        path = folder / "build" / page.strip("/") / "index.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(html, encoding="utf-8")
    (folder / "redirects.json").write_text(json.dumps(redirects), encoding="utf-8")
    return folder


def test_the_command_adds_new_addresses_and_keeps_the_old_ones(tmp_path) -> None:
    site = _built_site(tmp_path, {
        "/": '<div id="root"><h1 class="x" id="home">Home</h1><a id="für-alle"></a></div>',
        "/new/": '<h2 id="moved">Moved</h2>',
        "/old/": "<script>redirect</script>",
    }, {"/old/": "/new/"})
    (site / "addresses.txt").write_text("/\n/#home\n/old/\n/old/#moved\n", encoding="utf-8")
    assert docs_addresses.write_list(site) == []
    text = (site / "addresses.txt").read_text(encoding="utf-8")
    assert [line for line in text.splitlines() if not line.startswith("# ")] == [
        "/", "/#für-alle", "/#home", "/new/", "/new/#moved", "/old/", "/old/#moved"]
    # The list that the command writes needs no second run.
    assert docs_addresses.unlisted(docs_addresses.parse(text), docs_addresses.built_addresses(site)) == []


@pytest.mark.parametrize("line", ["/gone/", "/#gone"])
def test_the_command_does_not_drop_an_address(tmp_path, line: str) -> None:
    site = _built_site(tmp_path, {"/": '<h1 id="home">Home</h1>'}, {})
    (site / "addresses.txt").write_text(f"/\n{line}\n", encoding="utf-8")
    [problem] = docs_addresses.write_list(site)
    assert f"{line} is gone" in problem
    assert (site / "addresses.txt").read_text(encoding="utf-8") == f"/\n{line}\n"


def test_the_command_stops_without_a_build(tmp_path) -> None:
    [problem] = docs_addresses.write_list(_built_site(tmp_path, {}, {}))
    assert "is not built" in problem
