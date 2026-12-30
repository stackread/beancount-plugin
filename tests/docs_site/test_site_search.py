"""The search of the docs site: the field on each page and the index that the browser loads."""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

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


def _introduction(markdown: str) -> set[str]:
    """The words of a page between its title and its first section, without marks and addresses."""
    text = re.split(r"^#{2,3} ", markdown.partition("\n")[2], maxsplit=1, flags=re.MULTILINE)[0]
    words = (word.strip("`*[]().,:;?!\"'") for word in re.sub(r"\]\([^)]*\)|<[^>]*>", " ", text).split())
    return {word for word in words if word.isalpha()}


def test_the_search_finds_each_word_of_an_introduction(site) -> None:
    words = {page: _introduction((site.docs / page).read_text(encoding="utf-8")) for page in site.pages()}
    assert "synchronize" in words["guides/use-a-different-directory.md"]
    result = subprocess.run(
        ["node", str(Path(__file__).with_name("search_words.js")), str(site.built)],
        input=json.dumps(sorted(set().union(*words.values()))), capture_output=True, text=True, check=True)
    found = json.loads(result.stdout)
    missing = {page: sorted(word for word in words[page] if found[word] is not None
                            and BASE + address(page) not in {url.partition("#")[0] for url in found[word]})
               for page in site.pages()}
    assert {page: lost for page, lost in missing.items() if lost} == {}
