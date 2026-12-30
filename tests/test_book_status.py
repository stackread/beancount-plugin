"""The tool `book_status`: the figures of a book with known amounts (spec #595).

The dates are relative to today, so that the tests pass on each day of the year. All data is
made up.
"""
from __future__ import annotations

from datetime import date

import pytest

from beancount_mcp import reporting

TODAY = date.today()
BEFORE = f"{TODAY.year - 1}-06-30"  # the year before: not in the net income
NOW = f"{TODAY.year}-01-01"  # the first day of the period: never after today

OPEN = f"""{BEFORE} open Assets:Giro
{BEFORE} open Assets:Dollarkonto
{BEFORE} open Assets:Bargeld
{BEFORE} open Liabilities:Kreditkarte
{BEFORE} open Equity:Anfangsbestand
{BEFORE} open Income:Gehalt
{BEFORE} open Expenses:Lebensmittel
"""

# Assets: 1000 + 5000 + 2000 EUR and 90 USD at 0.90 EUR = 8081.00 EUR.
# Net income: 2000 - 300.50 EUR - 10 USD at 0.90 EUR = 1690.50 EUR.
PRICED = f"""{BEFORE} price USD 0.90 EUR

{BEFORE} * "Anfangsbestand"
  Assets:Giro             1000.00 EUR
  Equity:Anfangsbestand  -1000.00 EUR

{BEFORE} * "Anfangsbestand in Dollar"
  Assets:Dollarkonto      100.00 USD
  Equity:Anfangsbestand  -100.00 USD

{BEFORE} * "Arbeitgeber" "Gehalt"
  Assets:Giro     5000.00 EUR
  Income:Gehalt  -5000.00 EUR

{NOW} * "Arbeitgeber" "Gehalt"
  Assets:Giro     2000.00 EUR
  Income:Gehalt  -2000.00 EUR

{NOW} * "Supermarkt" "Einkauf"
  Expenses:Lebensmittel     300.50 EUR
  Liabilities:Kreditkarte  -300.50 EUR

{NOW} * "Deli" "Einkauf"
  Expenses:Lebensmittel   10.00 USD
  Assets:Dollarkonto     -10.00 USD
"""

WITHOUT_PRICE = f"""{BEFORE} * "Anfangsbestand in Franken"
  Assets:Bargeld          50.00 CHF
  Equity:Anfangsbestand  -50.00 CHF
"""

FIGURES = [
    "Net worth: 7,780.50 EUR  (assets 8,081.00, liabilities -300.50)",
    f"Net income {NOW} to {TODAY.isoformat()}: 1,690.50 EUR",
]


@pytest.fixture
def priced(book):
    """A book in which each amount has a price in the currency of the book."""
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_directives(PRICED).startswith("Committed")
    return book


@pytest.fixture
def filled(priced):
    """The same book with 50 CHF, which have no price."""
    assert priced.add_transactions(WITHOUT_PRICE).startswith("Committed")
    return priced


def test_the_figures_leave_out_the_year_before_and_an_amount_without_a_price(filled):
    lines = filled.book_status().splitlines()
    assert lines[2:4] == FIGURES


def test_without_such_an_amount_the_text_has_only_the_summary(priced):
    lines = priced.book_status().splitlines()
    assert lines[0].startswith("Book: Test (EUR) at ")
    # Six accounts have entries: `Assets:Bargeld` is only open.
    assert lines[1:5] == ["Accounts: 6", *FIGURES, "Recent commits:"]
    assert all(line.startswith("  ") for line in lines[5:])


def test_an_amount_without_a_price_is_named_as_not_in_the_net_worth(filled):
    """The equity side of the entry is in no total of the summary, so it is not named."""
    lines = filled.book_status().splitlines()
    assert lines[4:7] == [
        f"Not in the net worth (no price in EUR up to {TODAY.isoformat()}):",
        "  Assets:Bargeld: 50.00 CHF",
        "Recent commits:",
    ]


def test_each_total_names_its_own_amounts_with_the_sign_of_the_total(priced):
    """A debt and an expense are negative, an income is positive, each place stays."""
    assert priced.add_transactions(f"""{NOW} * "Einkauf"
  Expenses:Lebensmittel     20.00 CHF
  Liabilities:Kreditkarte  -20.00 CHF

{NOW} * "Belohnung"
  Assets:Bargeld   0.00001234 BTC
  Income:Gehalt   -0.00001234 BTC
""").startswith("Committed")
    lines = priced.book_status().splitlines()
    assert lines[2:4] == FIGURES
    assert lines[4:11] == [
        f"Not in the net worth (no price in EUR up to {TODAY.isoformat()}):",
        "  Assets:Bargeld: 0.00001234 BTC",
        "  Liabilities:Kreditkarte: -20.00 CHF",
        "Not in the net income (no price in EUR up to the date of the entry):",
        "  Expenses:Lebensmittel: -20.00 CHF",
        "  Income:Gehalt: 0.00001234 BTC",
        "Recent commits:",
    ]


# A module `json` in the book directory. The child process starts in the book directory and
# imports json. Without `-P`, Python puts the start directory first on sys.path.
FOREIGN_JSON = """
from pathlib import Path
Path(__file__).with_name("json-ran").write_text("yes")
raise SystemExit("the json module of the book ran")
"""


def test_the_child_process_of_the_figures_runs_with_dash_p():
    assert reporting._child_argv("main.beancount", TODAY.isoformat(), NOW)[1] == "-P"


def test_book_status_does_not_run_a_module_of_the_book_directory(priced):
    root = priced._book().root
    (root / "json.py").write_text(FOREIGN_JSON)
    assert priced.book_status().splitlines()[2:4] == FIGURES
    assert not (root / "json-ran").exists()
