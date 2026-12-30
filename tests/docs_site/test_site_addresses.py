"""The old addresses of the docs site: docs-site/addresses.txt, the redirects and the aliases (spec #598).

tests/test_docs_addresses.py checks the rules of tools/docs_addresses.py with made-up sites.
"""

from __future__ import annotations

import re
import subprocess

from built_site import SOURCE, build_small_site
from test_docs_addresses import docs_addresses

# Run the script of a page in a browser that has only an address, and print the new address.
OPEN = """
const [path, search, hash] = process.argv.slice(1);
const script = /<script>([^]*?)<\\/script>/.exec(require('node:fs').readFileSync(path, 'utf8'))[1];
const window = { location: { search, hash } };
new Function('window', script)(window);
process.stdout.write(window.location.href);
"""


def test_each_published_address_still_works(site) -> None:
    listed = docs_addresses.parse((SOURCE / docs_addresses.LIST).read_text(encoding="utf-8"))
    assert listed["/learn/"], "The list is empty"
    built = docs_addresses.built_addresses(SOURCE)
    problems = docs_addresses.lost(listed, built, site.redirects())
    assert not problems, "\n".join(problems)
    new = docs_addresses.unlisted(listed, built)
    assert not new, ("Add these addresses to the list with this command: "
                     f"uv run --project plugin python tools/docs_addresses.py\n{new}")


def test_a_redirect_keeps_the_anchor_and_an_alias_keeps_the_old_name_of_a_heading(tmp_path) -> None:
    listed = {"/": {"home"}, "/guides/old/": {"old", "first-step"}, "/learn/": {"learn", "the-book"}}
    small = build_small_site(tmp_path, {
        "README.md": "# Home\n\nA page.\n\n[a](guides/new.md#first-step)\n",
        "guides/new.md": ("# New\n\n<a id=\"old\"></a>\n\nThe new page.\n\n<a id=\"first-step\"></a>\n\n"
                          "## The first step has a new name\n\nText.\n"),
        "learn.md": "# Learn\n\nThe page about the book.\n\n<a id=\"the-book\"></a>\n\n## Your book\n\nText.\n",
    }, redirects={"/guides/old/": "/guides/new/"})
    assert small.returncode == 0, small.output
    assert small.addresses() == {"", "guides/new/", "guides/old/", "learn/"}

    page = small.built / "guides/old/index.html"
    opened = subprocess.run(["node", "-e", OPEN, str(page), "?a=b", "#first-step"],
                            capture_output=True, text=True, check=True)
    assert opened.stdout == "/beancount-plugin/guides/new/?a=b#first-step"

    # The alias is directly before its heading, and the heading is still a heading.
    html = small.html("guides/new.md")
    assert html.index('id="first-step"') < html.index('<h2') < html.index('id="the-first-step-has-a-new-name"')
    # The bar at the top of the page hides the target without a margin (src/theme/MDXComponents/A.js).
    # The scripts set the styles, so the file has only the name: it is different from the one of a link.
    [alias] = re.findall(r'<a id="first-step" class="([^"]+)"></a>', html)
    links = re.findall(r'<a [^>]*class="([^"]+)"[^>]*#first-step"', small.html("README.md"))
    assert links and alias not in links, (alias, links)
    assert "scrollMarginBlockStart" in small.scripts()
    built = docs_addresses.built_addresses(small.built.parent)
    assert docs_addresses.lost(listed, built, small.redirects()) == []


def test_the_build_fails_for_a_redirect_to_a_page_that_does_not_exist(tmp_path) -> None:
    small = build_small_site(tmp_path, {"README.md": "# Home\n"}, redirects={"/old/": "/gone/"})
    assert small.returncode != 0, "The build must fail for a redirect to no page"
    assert "/gone/" in small.output, small.output
