"""The figures of a book for ``book_status``: the net worth and the net income (``collect``).

WHAT THIS FILE IS CAREFUL ABOUT, each a mistake an earlier version made:

1. **It read numbers off rendered text.** Every figure came from bean-query's
   CSV output, and ``_amount`` took the FIRST number in the cell. A cell holding
   ``4000.00 GBP, 100.00 USD`` became ``4000.00`` — the GBP quantity, reported
   as dollars, with the real 100 USD dropped. Rendered text is also quantized to
   the book's display precision (``-5.5 EUR`` prints as ``-6 EUR``) and, for
   VND-scale quantities, crashes bean-query's renderer outright. Numbers now
   come from beanquery's Python API as ``Decimal`` per currency.
2. **``convert(position, 'USD')`` without a date values at the LATEST price.**
   Figures "as of 2024-12-31" valued 1,000 EUR at a rate first published on
   2025-06-30: 2,000.00 instead of 1,000.00. Assets and liabilities now convert
   at ``as_of`` (the closing rate), and income and expenses at each posting's own
   date — beanquery's ``convert(position, ccy, date)``, which is hledger's
   ``--value=then`` to the cent.
3. **The net income ran from inception.** "Net income" as of 2025-12-31
   included 2024's sales. It now covers ``period_start``..``as_of``: from
   1 January of the year to today.
4. An amount with no price into the currency of the book is never summed into a
   total. It is kept, labelled with its own currency, and listed in
   ``unconverted`` — a total that silently includes GBP-as-dollars is the defect
   in (1) again.
"""
from __future__ import annotations

import datetime
import json
import sys
from decimal import Decimal
from pathlib import Path

from .ledger import Ledger, LedgerError

# Root names of the two totals. Beancount lets a book rename them
# (`option "name_assets"`); this plugin's books do not, and the templates assume these.
BALANCE_ROOTS = ("Assets", "Liabilities")
PNL_ROOTS = ("Income", "Expenses")

CENT = Decimal("0.01")


# ------------------------------------------------------- the query child ----
def _query_book(main: str, as_of: str, period_start: str) -> dict:
    """Load the book once, run the two queries, return plain JSON.

    Runs in a CHILD process (see ``_run_queries``), never in the server: holding a whole parsed
    book in the long-lived MCP server process would keep that memory for the life of the
    process. The child also keeps the stall budget, which bean-query had.

    Numbers leave as ``str(Decimal)`` per currency, so nothing is rounded,
    quantized to a display precision, or merged across currencies here.
    """
    import datetime as _dt

    from beancount import loader
    from beanquery import query

    as_of_d = _dt.date.fromisoformat(as_of)
    start_d = _dt.date.fromisoformat(period_start)
    # Loader errors are what bean-check is for; bean-query ignored them too,
    # and the figures of a book with one bad line are still worth having.
    entries, _errors, options = loader.load_file(main)
    currencies = options.get("operating_currency") or []
    ccy = currencies[0] if currencies else "USD"

    def run(bql):
        _types, rows = query.run_query(entries, options, bql)
        return rows

    def positions(inv):
        # Positions of a sum of convert() results carry no cost: convert
        # returns an Amount, so each entry is one (number, currency) pair.
        if inv is None:
            return []
        return [[str(p.units.number), p.units.currency] for p in inv if p.units.number]

    def roots(names):
        return "^(" + "|".join(names) + ")(:|$)"

    # Net worth: everything up to as_of, valued at the as_of (closing) rate.
    balance = run(
        f"SELECT account, sum(convert(position, '{ccy}', {as_of_d})) AS balance "
        f"WHERE account ~ '{roots(BALANCE_ROOTS)}' AND date <= {as_of_d} "
        "GROUP BY account ORDER BY account"
    )
    # Net income: the period only, each posting at its own date's rate.
    pnl = run(
        f"SELECT account, sum(convert(position, '{ccy}', date)) AS balance "
        f"WHERE account ~ '{roots(PNL_ROOTS)}' "
        f"AND date >= {start_d} AND date <= {as_of_d} "
        "GROUP BY account ORDER BY account"
    )
    return {
        "currency": ccy,
        "balance": [[acct, positions(inv)] for acct, inv in balance],
        "pnl": [[acct, positions(inv)] for acct, inv in pnl],
    }


def _child_argv(main: str, as_of: str, period_start: str) -> list[str]:
    """The command that runs ``_query_book`` for this copy of this file.

    Imported by DIRECTORY name, not ``__name__``, so the child finds this
    module however the package was loaded. The directory is always real.

    🔴 ``-P`` is load-bearing. ``_run`` starts the child in the BOOK directory,
    and ``python -c`` puts the cwd ('') on sys.path ahead of the standard
    library — so without ``-P`` a ``json.py`` or ``csv.py`` in the book root
    ran inside the child (measured: the call failed with that file's
    traceback). The old ``bean-query`` console script never had the cwd on its
    path. A book is data, not configuration; a
    ledger directory routinely holds importer scripts. ``-P`` is Python 3.11+,
    which is this package's ``requires-python``.
    """
    here = Path(__file__).resolve()
    module = f"{here.parent.name}.{here.stem}"
    bootstrap = (
        "import json, sys, importlib; "
        "sys.path.insert(0, sys.argv[1]); "
        "m = importlib.import_module(sys.argv[2]); "
        "json.dump(m._query_book(*sys.argv[3:6]), sys.stdout)"
    )
    return [sys.executable, "-P", "-c", bootstrap, str(here.parent.parent), module,
            main, as_of, period_start]


def _run_queries(ledger: Ledger, as_of: str, period_start: str) -> dict:
    # `_run` applies BEAN_TIMEOUT to anything that is not git — the same stall
    # detector bean-query ran under — and turns a timeout into a LedgerTimeoutError, not a rejection.
    proc = ledger._run(*_child_argv(str(ledger.main), as_of, period_start), check=False)
    if proc.returncode != 0:
        # The old code swallowed every query failure into an empty section, so
        # a broken query produced figures of zero that looked like a book
        # with nothing in it. Figures that cannot be computed say so.
        tail = "\n".join((proc.stderr or proc.stdout).strip().splitlines()[-5:])
        raise LedgerError("Could not compute the figures of the book:\n" + tail)
    return json.loads(proc.stdout)


# -------------------------------------------------------------- assembly ----
def _split(positions: list, ccy: str) -> tuple[Decimal, list[dict]]:
    """Amount in the currency of the book, plus every other currency kept apart."""
    amount = Decimal(0)
    other = []
    for number, currency in positions:
        if currency == ccy:
            amount += Decimal(number)
        else:
            other.append({"currency": currency, "amount": Decimal(number)})
    return amount, other


def collect(ledger: Ledger) -> dict:
    """The totals from 1 January to today, and each amount that is in no total."""
    today = datetime.date.today()
    as_of, period_start = today.isoformat(), f"{today.year:04d}-01-01"
    raw = _run_queries(ledger, as_of, period_start)
    ccy = raw["currency"]
    t = {root: Decimal(0) for root in BALANCE_ROOTS + PNL_ROOTS}
    unconverted: list[dict] = []
    for account, positions in raw["balance"] + raw["pnl"]:
        amount, other = _split(positions, ccy)
        # Rounded to the cent for each account BEFORE the sum. Float only at the edge.
        t[account.split(":", 1)[0]] += amount.quantize(CENT)
        unconverted.extend(
            {"account": account, "currency": o["currency"], "amount": float(o["amount"])}
            for o in other
        )
    return {
        "title": _title(ledger),
        "currency": ccy,
        "as_of": as_of,
        "period_start": period_start,
        # Amounts with no price into `currency` on the date that mattered. In
        # NO total below — listed so that `left_out` can name them.
        "unconverted": unconverted,
        "totals": {
            "assets": float(t["Assets"]),
            "liabilities": float(t["Liabilities"]),
            "net_worth": float(t["Assets"] + t["Liabilities"]),
            "net_income": float(-(t["Income"] + t["Expenses"])),
        },
    }


def left_out(data: dict) -> list[str]:
    """The lines of ``book_status`` that name each amount in no total, or [].

    ``data`` is the result of ``collect``. The net worth needs a price up to ``as_of``, the net
    income a price up to the date of the entry, so the two groups differ. An amount has
    the sign that it would have in its total: an expense is negative, an income is positive.
    Equity is in neither total, so its amounts are not named.
    """
    ccy = data["currency"]
    groups = (
        (f"Not in the net worth (no price in {ccy} up to {data['as_of']}):",
         BALANCE_ROOTS, 1),
        (f"Not in the net income (no price in {ccy} up to the date of the entry):",
         PNL_ROOTS, -1),
    )
    lines = []
    for head, names, sign in groups:
        amounts = [
            f"  {row['account']}: {_foreign(sign * row['amount'], row['currency'])}"
            for row in data["unconverted"] if row["account"].split(":", 1)[0] in names
        ]
        if amounts:
            lines += [head, *amounts]
    return lines


def _title(ledger: Ledger) -> str:
    for line in ledger.main.read_text().splitlines():
        if line.startswith('option "title"'):
            parts = line.split('"')
            if len(parts) >= 4:
                return parts[3]
    return "Your book"


def _foreign(amount: float, currency: str) -> str:
    # Enough places for the amount as booked — 0.12345678 BTC must not print
    # as 0.12 — and always the currency code beside it, because a bare 4,000.00
    # in a dollar book reads as dollars.
    return f"{amount:,.{max(2, -Decimal(str(amount)).as_tuple().exponent)}f} {currency}"
