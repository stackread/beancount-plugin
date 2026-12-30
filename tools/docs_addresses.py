"""Write the list of the published addresses of the docs site again (spec #598, "Addresses").

Usage (build the site first: npm --prefix docs-site run build):
    uv run --project plugin python tools/docs_addresses.py

The list is docs-site/addresses.txt: each page of the site and each of its anchors, one in a line,
without the base "https://stackread.github.io/beancount-plugin". An end user can have a link to each
of them. So the list only grows: the script adds the new addresses of the build and keeps the old
ones.

The script stops with an error and changes no file when an address of the list does not work on the
built site:

- A page is gone, and docs-site/redirects.json names no new address for it.
- An anchor is gone, and its page has no alias for it. After a redirect, the new page needs the alias,
  because the redirect keeps the anchor of the old link.

The message gives the repair. dev/README.md, section "Keep the old addresses", describes it. To drop
an address on purpose, delete its line by hand.

tests/docs_site/test_site_addresses.py runs the same check on each build. It also fails when the
list does not have a page or an anchor of the site. The changelog is an exception: each release adds
headings to it, and it never changes the old ones.

Exit code 0: the list is written, or it is up to date. 1: an error, no file changed.
"""

from __future__ import annotations

import json
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "docs-site"
LIST = "addresses.txt"
REDIRECTS = "redirects.json"
CHANGELOG = "/changelog/"
HEADER = """\
# The published addresses of the docs site: each page and each anchor that a link of an end user can have.
# Do not delete a line. Write the list again: uv run --project plugin python tools/docs_addresses.py
"""

Addresses = dict[str, set[str]]  # the address of a page, for example "/learn/" -> its anchors


class _Anchors(HTMLParser):
    """The ids of the headings and of the elements <a>: the anchors that the Markdown file gives."""

    def __init__(self) -> None:
        super().__init__()
        self.found: set[str] = set()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        name = dict(attrs).get("id")
        if name and tag in {"a", "h1", "h2", "h3", "h4", "h5", "h6"}:
            self.found.add(name)


def redirects(site: Path) -> dict[str, str]:
    """The redirects of a folder docs-site: old address -> new address."""
    return json.loads((site / REDIRECTS).read_text(encoding="utf-8"))


def built_addresses(site: Path) -> Addresses:
    """The pages of the build in a folder docs-site, without the pages of the redirects."""
    built, old = site / "build", redirects(site)
    pages: Addresses = {}
    for path in built.rglob("index.html"):
        folder = path.parent.relative_to(built).as_posix()
        address = "/" if folder == "." else f"/{folder}/"
        if address not in old:
            parser = _Anchors()
            parser.feed(path.read_text(encoding="utf-8"))
            pages[address] = parser.found
    return pages


def parse(text: str) -> Addresses:
    """The addresses of the text of a list."""
    listed: Addresses = {}
    for line in text.splitlines():
        if line and not line.startswith("#"):
            page, _, anchor = line.partition("#")
            listed.setdefault(page, set()).update({anchor} - {""})
    return listed


def render(addresses: Addresses) -> str:
    """The text of a list: each page, then its anchors, in the order of the alphabet."""
    lines = [line for page in sorted(addresses)
             for line in (page, *(f"{page}#{anchor}" for anchor in sorted(addresses[page])))]
    return HEADER + "".join(f"{line}\n" for line in lines)


def _file(page: str) -> str:
    return f"docs/{page.strip('/') or 'README'}.md"


def lost(listed: Addresses, site: Addresses, moved: dict[str, str]) -> list[str]:
    """Each address of the list that does not work on the site, with its repair."""
    problems = []
    for page in sorted(listed):
        target = page if page in site else moved.get(page)
        if target is None:
            problems.append(f"The page {page} is gone. Add a redirect to docs-site/{REDIRECTS}: "
                            f'"{page}": "<address of the new page>".')
        elif target not in site:
            problems.append(f"The redirect of {page} in docs-site/{REDIRECTS} goes to {target}. This is not "
                            "the address of a page. Write it as in this list, without an anchor.")
        else:
            problems += [f"The anchor {page}#{anchor} is gone. Add the alias <a id=\"{anchor}\"></a> to "
                         f"{_file(target)}, on a line before the new heading. For the title of the page, add "
                         "it below the title."
                         for anchor in sorted(listed[page] - site[target])]
    return problems


def unlisted(listed: Addresses, site: Addresses) -> list[str]:
    """Each address of the site that the list does not have. The anchors of the changelog do not count."""
    new = [page for page in site if page not in listed]
    new += [f"{page}#{anchor}" for page, anchors in site.items() if page != CHANGELOG
            for anchor in anchors - listed.get(page, set())]
    return sorted(new)


def write_list(site: Path) -> list[str]:
    """Write the list of a folder docs-site again. Return the problems: then no file changed."""
    path, built = site / LIST, built_addresses(site)
    if not built:
        return ["The docs site is not built. Run this command first: npm --prefix docs-site run build"]
    listed = parse(path.read_text(encoding="utf-8")) if path.exists() else {}
    problems = lost(listed, built, redirects(site))
    if not problems:
        path.write_text(render({page: listed.get(page, set()) | built.get(page, set())
                                for page in listed.keys() | built.keys()}), encoding="utf-8")
    return problems


def main() -> int:
    problems = write_list(SITE)
    if problems:
        print("\n".join([*problems, f"docs-site/{LIST} did not change."]), file=sys.stderr)
        return 1
    print(f"docs-site/{LIST} has each address of the site.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
