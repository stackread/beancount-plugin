"""The public texts describe the product with the same words (spec #599, section "Public texts"; ticket #631)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
TEXT = ("Keep your household book with Claude, for private persons and households: import bank statements and "
        "receipts, check each entry, see where your money goes. Local files, checked by Beancount.")


def _first_paragraph(path: Path) -> str:
    """The paragraph after the title of a Markdown page, on one line."""
    return " ".join(path.read_text(encoding="utf-8").split("\n\n")[1].split())


def test_the_marketplace_and_the_manifest_have_the_public_text() -> None:
    marketplace = json.loads((ROOT / ".claude-plugin" / "marketplace.json").read_text(encoding="utf-8"))
    manifest = json.loads((ROOT / "plugin" / ".claude-plugin" / "plugin.json").read_text(encoding="utf-8"))
    assert [plugin["description"] for plugin in marketplace["plugins"]] == [TEXT]
    assert manifest["description"] == TEXT


@pytest.mark.parametrize("page", ["plugin/README.md", "docs/README.md"])
def test_the_page_starts_with_the_public_text(page: str) -> None:
    assert _first_paragraph(ROOT / page) == TEXT, f"{page}: the first paragraph is the public text of spec #599."
