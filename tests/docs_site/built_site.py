"""The built docs site of docs-site/ for the tests of this folder: its pages, and small builds."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs"
SOURCE = ROOT / "docs-site"
# Files of docs-site/ that a small build does not take over: what npm and Docusaurus write, and
# the navigation and the redirects, which name the pages of the real docs.
NOT_COPIED = ("node_modules", "build", ".docusaurus", "navigation.json", "redirects.json")


def address(page: str) -> str:
    """The address of a page of docs/ on the site: README.md is "", learn.md is "learn/"."""
    return "" if page == "README.md" else page.removesuffix(".md") + "/"


@dataclass(frozen=True)
class Site:
    """A built site and the folder with its Markdown files."""

    docs: Path
    built: Path

    def pages(self) -> list[str]:
        """Each page of the docs folder for end users: all but agents/ (spec #515, O4)."""
        names = (p.relative_to(self.docs).as_posix() for p in self.docs.rglob("*.md"))
        return sorted(name for name in names if not name.startswith("agents/"))

    def addresses(self) -> set[str]:
        """The address of each page of the build, also of the page that each redirect gets."""
        folders = (p.parent.relative_to(self.built).as_posix() for p in self.built.rglob("index.html"))
        return {"" if folder == "." else f"{folder}/" for folder in folders}

    def redirects(self) -> dict[str, str]:
        """The redirects of the site: old address -> new address, each with a "/" at its start."""
        return json.loads((self.built.parent / "redirects.json").read_text(encoding="utf-8"))

    def html(self, page: str) -> str:
        return (self.built / address(page) / "index.html").read_text(encoding="utf-8")

    def ids(self, page: str) -> set[str]:
        """The ids of the elements of a page: a link can end with each of them."""
        return set(re.findall(r'\bid="([^"]+)"', self.html(page)))

    def scripts(self) -> str:
        """The text of all scripts of the site."""
        return "".join(p.read_text(encoding="utf-8") for p in (self.built / "assets/js").glob("*.js"))


@dataclass(frozen=True)
class SmallBuild(Site):
    """A small site and the result of its build."""

    returncode: int
    output: str


def build_small_site(folder: Path, pages: dict[str, str], without: tuple[str, ...] = (),
                     redirects: dict[str, str] | None = None) -> SmallBuild:
    """Build made-up pages (name -> text) with the configuration and the overrides of docs-site/.

    The copy of docs-site/ is beside the folder docs/, as in the repository. It shares only the
    installed packages. It has its own generated files and no cache on the disk: builds of
    different docs folders with one webpack cache fail without a defect.

    without: files of docs-site/ that the copy does not have.
    redirects: the content of its redirects.json. The default is no redirect.
    """
    copy, docs = folder / "docs-site", folder / "docs"
    shutil.copytree(SOURCE, copy, ignore=lambda path, _names: NOT_COPIED if Path(path) == SOURCE else ())
    for name in without:
        (copy / name).unlink()
    (copy / "node_modules").symlink_to(SOURCE / "node_modules", target_is_directory=True)
    for name, text in pages.items():
        (docs / name).parent.mkdir(parents=True, exist_ok=True)
        (docs / name).write_text(text, encoding="utf-8")
    site = Site(docs, copy / "build")
    navigation = {"docs": [name.removesuffix(".md") for name in site.pages()]}
    (copy / "navigation.json").write_text(json.dumps(navigation), encoding="utf-8")
    (copy / "redirects.json").write_text(json.dumps(redirects or {}), encoding="utf-8")
    result = subprocess.run(
        ["node", str(SOURCE / "node_modules/@docusaurus/core/bin/docusaurus.mjs"), "build", "--no-minify"],
        cwd=copy, capture_output=True, text=True, check=False,
        env={**os.environ, "DOCUSAURUS_NO_PERSISTENT_CACHE": "true"})
    return SmallBuild(docs, site.built, result.returncode, result.stdout + result.stderr)
