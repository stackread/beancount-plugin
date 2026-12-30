"""The docs and the plugin do not name a removed group or part (spec #595; ticket #612).

The plugin is only for private persons and households (ADR 0595). Not checked: the shipped page
`plugin/mcp/beancount_mcp/webui/` and the released entries in `docs/changelog.md`. The part of
the changelog before its first released version is checked.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CHECKED = ["docs", "plugin", "README.md", "dev/README.md"]
SHIPPED_PAGE = "plugin/mcp/beancount_mcp/webui/"
CHANGELOG = "docs/changelog.md"
# A space in a name stands for each white space: a name can continue on the next line.
REMOVED = [
    # The groups
    "Kleinunternehm", "Projektmanage", "project manager", "small business",
    # The examples of a business
    "Receivable:<Customer>", "Income:Consulting", "Income:Sales", '"Stripe"', "Acme",
    # The parts
    "Steuern:SVS", "generate_report", "report excel", "openpyxl", "anonymize_book",
]
RELEASED = re.compile(r"^## \d+\.\d+\.\d+", re.M)
PATTERN = re.compile("|".join(re.escape(name).replace(r"\ ", r"\s+") for name in REMOVED), re.I)


def _files() -> list[str]:
    """The tracked files only: local book data (AGENTS.md) stays out of the check."""
    out = subprocess.run(["git", "ls-files", "-z", "--", *CHECKED], cwd=ROOT, check=True,
                         capture_output=True).stdout.decode()
    return [name for name in out.split("\0")
            if name and not name.startswith(SHIPPED_PAGE)]


def checked_text(name: str, text: str) -> str:
    """The text of a file without the released entries of the changelog."""
    released = RELEASED.search(text) if name == CHANGELOG else None
    return text[:released.start()] if released else text


def matches(text: str) -> list[tuple[int, str]]:
    """The line number and the text of each removed name."""
    return [(text.count("\n", 0, m.start()) + 1, m.group()) for m in PATTERN.finditer(text)]


@pytest.mark.parametrize(("text", "expected"), [
    # The groups
    ("Für Kleinunternehmen", [(1, "Kleinunternehm")]),
    ("die KLEINUNTERNEHMERREGELUNG", [(1, "KLEINUNTERNEHM")]),
    ("Testbuch Projektmanager", [(1, "Projektmanage")]),
    ("a Project Manager", [(1, "Project Manager")]),
    ("one\nfor a small\nbusiness", [(2, "small\nbusiness")]),
    # The examples of a business
    ("Assets:Receivable:<Customer>", [(1, "Receivable:<Customer>")]),
    ("Income:Consulting  -100 EUR", [(1, "Income:Consulting")]),
    ("Income:Sales  -100 EUR", [(1, "Income:Sales")]),
    ('2026-12-01 * "Stripe" "Payout"', [(1, '"Stripe"')]),
    ("SALARY ACME LTD", [(1, "ACME")]),
    # The parts
    ("Expenses:Steuern:SVS", [(1, "Steuern:SVS")]),
    ("the tool `generate_report`", [(1, "generate_report")]),
    ("`/beancount:report excel`", [(1, "report excel")]),
    ("import openpyxl", [(1, "openpyxl")]),
    ("tools/anonymize_book.py", [(1, "anonymize_book")]),
    # Allowed text
    ("Assets:Receivable:Expenses", []),
    ("Expenses:Steuern:Finanzamt", []),
    ("The workbooks of earlier versions stay. An Excel export of the bank.", []),
])
def test_matches_finds_each_removed_name(text: str, expected: list[tuple[int, str]]) -> None:
    assert matches(text) == expected


@pytest.mark.parametrize(("name", "text", "expected"), [
    # The entries of the changelog without a release
    ("docs/changelog.md", "# Changelog\n\n## Unreleased\n\n- openpyxl\n\n## 0.4.0 - 2026-12-19\n\n- Acme\n",
     [(5, "openpyxl")]),
    ("docs/changelog.md", "# Changelog\n\n## 0.4.0 - 2026-12-19\n\n- openpyxl\n", []),
    ("docs/changelog.md", "# Changelog\n\n## Unreleased\n\n- openpyxl\n", [(5, "openpyxl")]),
    # A heading with a version in another file ends nothing
    ("docs/learn.md", "## 0.4.0 - 2026-12-19\n\nopenpyxl\n", [(3, "openpyxl")]),
])
def test_only_the_released_entries_of_the_changelog_are_skipped(
        name: str, text: str, expected: list[tuple[int, str]]) -> None:
    assert matches(checked_text(name, text)) == expected


def test_the_docs_and_the_plugin_do_not_name_a_removed_group_or_part() -> None:
    names = _files()
    for name in ("README.md", "dev/README.md", "docs/README.md", CHANGELOG, "docs/reference/mcp-tools.md",
                 "plugin/.claude-plugin/plugin.json", "plugin/mcp/beancount_mcp/charts.py"):
        assert name in names
    found = [f"{name}:{line} ({text})" for name in names if (ROOT / name).is_file()
             for line, text in matches(checked_text(
                 name, (ROOT / name).read_text(encoding="utf-8", errors="replace")))]
    assert found == [], "Remove these names (spec #595, ADR 0595): " + ", ".join(found)
