"""The links of the docs site. Each build of a small site takes over the files of docs-site/."""

from __future__ import annotations

import re

import pytest

from built_site import ROOT, build_small_site
from test_docs import anchors

LEARN = "# Learn\n\n## Notes\n\n## Notes\n"
CHANGELOG = ("# Changelog\n\n## 1.0\n\n### Added\n\n### Changed\n\n## 0.9\n\n### Added\n\n### Changed\n\n"
             "## Konto für Ausgaben\n\n## Use [Viewer](https://example.com/)\n\n<a id=\"old-name\"></a>\n")


def test_the_build_passes_for_good_links_and_keeps_the_anchors_of_github(tmp_path) -> None:
    small = build_small_site(tmp_path, {
        "README.md": "# Home\n\n[a](learn.md#notes)\n\n[b](learn.md#notes-1)\n\n[c](learn.md)\n",
        "learn.md": LEARN,
        "changelog.md": CHANGELOG,
        "agents/domain.md": "# Domain docs\n",
        "guides/agents/page.md": "# Page\n",
    })
    assert small.returncode == 0, small.output
    # agents/ of the root is not on the site, but a folder agents/ below another folder is.
    assert small.addresses() == {"", "learn/", "changelog/", "guides/agents/page/"}
    expected = anchors(small.docs / "changelog.md")
    assert {"added-1", "konto-für-ausgaben", "use-viewer", "old-name"} <= expected
    assert expected <= small.ids("changelog.md")


def test_a_picture_with_a_link_to_its_own_file_opens_the_file(tmp_path) -> None:
    """A diagram links to its PNG, so that a reader on a phone can enlarge it (spec #598)."""
    (tmp_path / "docs" / "images").mkdir(parents=True)
    (tmp_path / "docs" / "images" / "a.png").write_bytes((ROOT / "dev" / "architecture-v4.png").read_bytes())
    small = build_small_site(tmp_path, {"README.md": "# Home\n\n[![A diagram](images/a.png)](images/a.png)\n"})
    assert small.returncode == 0, small.output
    links = re.findall(r'<a [^>]*href="/beancount-plugin/(assets/files/[^"]+)"', small.html("README.md"))
    assert len(links) == 1, "The picture needs one link to its file."
    assert not links[0].endswith("/"), f"{links[0]}: the \"/\" at the end breaks the link to the file."
    assert (small.built / links[0]).is_file(), f"The site has no file {links[0]}."


@pytest.mark.parametrize(("link", "target", "message"), [
    ("learn.md#no-such-heading", "/learn/#no-such-heading", "broken anchors"),
    ("../README.md", "../README.md", "couldn't be resolved"),
    ("gone.md", "gone.md", "couldn't be resolved"),
], ids=["broken-anchor", "leaves-docs", "missing-page"])
def test_the_build_fails_for_a_broken_link(tmp_path, link: str, target: str, message: str) -> None:
    # The file exists, so that only the border of docs/ makes the link "../README.md" wrong.
    (tmp_path / "README.md").write_text("# Outside of docs\n", encoding="utf-8")
    small = build_small_site(tmp_path, {"README.md": f"# Home\n\n[a]({link})\n", "learn.md": LEARN})
    assert small.returncode != 0, f"The build must fail for {link}"
    assert message in small.output and target in small.output, small.output
