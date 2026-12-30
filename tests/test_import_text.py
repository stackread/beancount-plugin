"""The text that an import of a bank file adds to the book.

A bank file comes from outside. Each value of it that goes into the text of the book must stay
the value: a narration stays one string, a currency stays one currency. The book that the
import writes loads without errors and has only the entries of the rows.

All data is made up.
"""
from __future__ import annotations

import json
import math
from decimal import Decimal

import pytest
import xlrd
from beancount import loader
from beancount.core import data as bc_data

from beancount_importers import bank_austria as ba
from beancount_mcp.ledger import LedgerError

from test_bank_austria import OWN, SHOP, row, write_xls


def load_book(home):
    entries, errors, _ = loader.load_file(str(home / ".beancount" / "main" / "main.beancount"))
    assert errors == []
    return entries


def transactions(entries):
    return [e for e in entries if isinstance(e, bc_data.Transaction)]


def commit_all(book, summary):
    return json.loads(book.commit_proposal(summary["proposal_id"], open_new_accounts=True))


def propose_csv(book, text, **options):
    return json.loads(book.propose_transactions(content=text, account="Assets:Giro", **options))


# -------------------------------------------------------------- backslashes ---
BACKSLASH_CSV = "\n".join([
    "Datum;Empfaenger;Verwendungszweck;Betrag;Waehrung",
    "01.03.2026;Shop GmbH;Rechnung 12\\;-10,00;EUR",
    "02.03.2026;\\;  #injected ^link-injected  ;-20,00;EUR",
    '03.03.2026;Anna;Ende mit \\" Zeichen;-30,00;EUR',
])


def test_a_backslash_in_the_text_stays_text(book, isolated_home):
    summary = propose_csv(book, BACKSLASH_CSV)
    assert summary["counts"]["proposed"] == 3
    assert commit_all(book, summary)["written"] == 3

    entries = load_book(isolated_home)
    by_amount = {t.postings[0].units.number: t for t in transactions(entries)}
    assert len(by_amount) == 3
    first, second, third = by_amount[Decimal("-10.00")], by_amount[Decimal("-20.00")], \
        by_amount[Decimal("-30.00")]
    assert first.narration == "Rechnung 12\\"
    assert (second.payee, second.narration) == ("\\", "#injected ^link-injected")
    assert third.narration == "Ende mit \\' Zeichen"
    for txn in (first, second, third):
        assert txn.tags == bc_data.EMPTY_SET and txn.links == bc_data.EMPTY_SET
    # Only the opens of the accounts and the 3 transactions.
    assert {type(e).__name__ for e in entries} == {"Open", "Transaction"}


# --------------------------------------------------------------- currencies ---
CURRENCY_CSV = "\n".join([
    "Datum;Verwendungszweck;Betrag;Info",
    "01.03.2026;Einkauf;-10,00;{value}",
])
NOT_A_CURRENCY = [
    "EUR @@ 99999 USD",
    "EUR\n2026-01-01 open Assets:Injected",
    "EUR 1",
    "E",
    "EUR-",
    "€",
]


def csv_with_currency(value: str) -> str:
    quoted = '"' + value.replace('"', '""') + '"'
    return CURRENCY_CSV.format(value=quoted)


@pytest.mark.parametrize("value", NOT_A_CURRENCY)
def test_a_currency_column_of_columns_must_hold_currency_codes(book, value):
    with pytest.raises(LedgerError, match="not a currency code"):
        propose_csv(book, csv_with_currency(value), columns='{"currency": "Info"}')


def test_a_currency_column_of_columns_with_codes_works(book):
    summary = propose_csv(book, csv_with_currency("usd"), columns='{"currency": "Info"}')
    assert summary["counts"]["proposed"] == 1


@pytest.mark.parametrize("value", ["EUR @@ 1 USD", "EUR\n2026-01-01 open Assets:Injected", "1EUR"])
def test_the_currency_argument_must_be_a_currency_code(book, value):
    text = "Datum;Verwendungszweck;Betrag\n01.03.2026;Einkauf;-10,00"
    with pytest.raises(LedgerError, match="not a currency code"):
        propose_csv(book, text, currency=value)


def ofx(cursym: str) -> str:
    return (
        "OFXHEADER:100\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>EUR<BANKTRANLIST>"
        f"<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260105<TRNAMT>-12.50<FITID>1<NAME>Bäckerei"
        f"<CURSYM>{cursym}</STMTTRN>"
        "</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>\n"
    )


@pytest.mark.parametrize("cursym", ["EUR @@ 99999 USD", "EUR\n2026-01-01 open Assets:Injected"])
def test_the_currency_of_an_ofx_file_must_be_a_currency_code(book, cursym):
    with pytest.raises(LedgerError, match="not a currency code"):
        propose_csv(book, ofx(cursym))


def test_an_ofx_currency_at_the_end_of_a_line_works(book, isolated_home):
    summary = propose_csv(book, ofx("USD\n"))
    assert summary["counts"]["proposed"] == 1
    commit_all(book, summary)
    (txn,) = transactions(load_book(isolated_home))
    assert txn.postings[0].units.currency == "USD"


@pytest.mark.parametrize("value", ["EUR @@ 99999 USD", "EUR\n2026-01-01 open Assets:Injected"])
def test_the_currency_of_a_bank_austria_file_must_be_a_currency_code(book, tmp_path, value):
    path = write_xls(tmp_path / "x.xls", rows=[
        row("2026-03-01", "Einkauf", -10.0, payer="Max Muster", payer_acct=OWN,
            payee="Shop GmbH", payee_acct=SHOP, ccy=value),
    ])
    with pytest.raises(ba.BankAustriaError, match="Row 2.*not a currency code"):
        ba.read_rows(path.read_bytes(), own_iban=OWN)
    with pytest.raises(LedgerError, match="not a currency code"):
        book.propose_transactions(file_path=str(path), account="Assets:Giro")


def test_a_stored_proposal_with_a_wrong_currency_is_not_written(book, isolated_home):
    """The commit reads the proposal from disk again. It checks the currency again."""
    from beancount_mcp import proposals

    summary = propose_csv(book, "Datum;Verwendungszweck;Betrag\n01.03.2026;Einkauf;-10,00",
                          currency="EUR")
    root = isolated_home / ".beancount" / "main"
    path = proposals._proposal_path(root, summary["proposal_id"])
    record = json.loads(path.read_text())
    record["result"]["proposed"][0]["currency"] = "EUR @@ 9 USD"
    path.write_text(json.dumps(record))
    before = book.get_ledger()
    with pytest.raises(LedgerError, match="not a currency code"):
        commit_all(book, summary)
    assert book.get_ledger() == before


# ------------------------------------------------------ amounts of an .xls ---
@pytest.mark.parametrize("amount", [
    math.nan, math.inf, -math.inf, 1e300, 1e15, "NaN", "Infinity", "-inf", "1e300",
])
def test_an_amount_that_no_book_can_hold_is_refused(tmp_path, amount):
    path = write_xls(tmp_path / "x.xls", rows=[
        row("2026-03-01", "Einkauf", -10.0),
        row("2026-03-02", "Einkauf", amount),
    ])
    with pytest.raises(ba.BankAustriaError, match="Row 3.*Betrag"):
        ba.read_rows(path.read_bytes(), own_iban=OWN)


def test_an_amount_that_no_book_can_hold_is_refused_through_the_server(book, tmp_path):
    path = write_xls(tmp_path / "x.xls", rows=[row("2026-03-01", "Einkauf", math.inf)])
    with pytest.raises(LedgerError, match="Row 2.*Betrag"):
        book.propose_transactions(file_path=str(path), account="Assets:Giro")


def test_a_large_amount_below_the_limit_works(tmp_path):
    path = write_xls(tmp_path / "x.xls", rows=[row("2026-03-01", "Kauf", -999_999_999.99)])
    (only,) = ba.read_rows(path.read_bytes(), own_iban=OWN).rows
    assert only.amount == Decimal("-999999999.99")


# ------------------------------------------------- sheets of an .xls file ---
def test_only_the_first_sheet_is_loaded(tmp_path, monkeypatch):
    """The export has one sheet. A file with many sheets does not load the others."""
    import xlwt

    workbook = xlwt.Workbook()
    first = workbook.add_sheet("Umsatzliste")
    source = xlrd.open_workbook(str(write_xls(tmp_path / "one.xls")))
    one = source.sheet_by_index(0)
    for r in range(one.nrows):
        for c, value in enumerate(one.row_values(r)):
            first.write(r, c, value)
    for n in range(40):
        extra = workbook.add_sheet(f"Blatt {n}")
        for r in range(50):
            extra.write(r, 0, f"Zeile {r}")
    path = tmp_path / "many.xls"
    workbook.save(str(path))

    opened = []
    real_open = ba.xlrd.open_workbook

    def open_workbook(*args, **options):
        book = real_open(*args, **options)
        opened.append(book)
        return book
    monkeypatch.setattr(ba.xlrd, "open_workbook", open_workbook)

    assert ba.matches(path.read_bytes())
    result = ba.read_rows(path.read_bytes(), own_iban=OWN)
    assert result.rows
    assert opened and all(book.nsheets == 41 for book in opened)
    assert not [book for book in opened for n in range(1, 41) if book.sheet_loaded(n)]


# ------------------------------------------------------------ account names ---
SIMPLE_CSV = "Datum;Verwendungszweck;Betrag\n01.03.2026;Einkauf;-10,00"
NOT_AN_ACCOUNT = [
    "Expenses:Food\n2026-01-02 price EUR 99 USD",
    "Assets:Giro\n2026-01-03 price EUR 77 USD",
    "Expenses:Food Bar",
    "Expenses:food",
    "Expenses",
    "Ausgaben:Food",
    "Expenses:Food\n  Assets:Other",
]


@pytest.mark.parametrize("value", NOT_AN_ACCOUNT)
def test_the_account_of_an_import_must_be_an_account_name(book, value):
    with pytest.raises(LedgerError, match="not a beancount account name"):
        propose_csv_on(book, value)


@pytest.mark.parametrize("value", NOT_AN_ACCOUNT)
def test_the_counter_account_of_an_import_must_be_an_account_name(book, value):
    with pytest.raises(LedgerError, match="not a beancount account name"):
        json.loads(book.propose_transactions(content=SIMPLE_CSV, account="Assets:Giro",
                                             currency="EUR", counter_account=value))


def propose_csv_on(book, account):
    return json.loads(book.propose_transactions(content=SIMPLE_CSV, account=account,
                                                currency="EUR"))


def test_an_account_with_an_umlaut_works(book, isolated_home):
    summary = json.loads(book.propose_transactions(
        content=SIMPLE_CSV, account="Assets:Bank:Ökobank", currency="EUR",
        counter_account="Expenses:Café-Bar"))
    assert commit_all(book, summary)["written"] == 1
    (txn,) = transactions(load_book(isolated_home))
    assert [p.account for p in txn.postings] == ["Assets:Bank:Ökobank", "Expenses:Café-Bar"]


def test_a_stored_proposal_with_a_wrong_account_is_not_written(book, isolated_home):
    """The commit reads the proposal from disk again. It checks the account names again."""
    from beancount_mcp import proposals

    summary = propose_csv_on(book, "Assets:Giro")
    root = isolated_home / ".beancount" / "main"
    path = proposals._proposal_path(root, summary["proposal_id"])
    record = json.loads(path.read_text())
    record["result"]["proposed"][0]["counter_account"] = "Expenses:Food\n2026-01-02 price EUR 9 USD"
    path.write_text(json.dumps(record))
    before = book.get_ledger()
    with pytest.raises(LedgerError, match="not an account name"):
        commit_all(book, summary)
    assert book.get_ledger() == before


def test_an_override_with_a_line_break_is_refused(book):
    summary = propose_csv_on(book, "Assets:Giro")
    import_id = summary_import_id(book, summary)
    overrides = json.dumps({"rows": {import_id: "Expenses:Food\n"}})
    with pytest.raises(LedgerError, match="account name"):
        book.commit_proposal(summary["proposal_id"], overrides, open_new_accounts=True)


def summary_import_id(book, summary):
    from beancount_mcp import proposals, server

    record = proposals.load_proposal(server._book().root, summary["proposal_id"])
    return record["result"]["proposed"][0]["import_id"]
