"""Shared setup of the tests of the docs site in docs-site/ (Docusaurus, spec #597).

The tests of this folder check the built site, as the end user gets it. Step 2 (Docs site) of
tools/check.sh installs and builds the site, then runs this folder. Step 1 (Tests) leaves the
folder out with --ignore.
"""

from __future__ import annotations

import sys

import pytest

from built_site import DOCS, ROOT, SOURCE, Site

sys.path.insert(0, str(ROOT / "tests"))  # test_docs.py has the anchors of GitHub


@pytest.fixture(scope="session")
def site() -> Site:
    """The build of the real docs in docs-site/build/. The fixture does not build it."""
    built = SOURCE / "build"
    assert (built / "index.html").exists(), "Build the docs site first: npm --prefix docs-site run build"
    return Site(DOCS, built)
