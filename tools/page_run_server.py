"""Serve a built page "Haushaltsbuch" with a new Testbuch, for tools/check_page_run.mjs and
tools/app_pictures.mjs.

Usage, from the root directory of the repository:

    uv run --project plugin python tools/page_run_server.py <folder of the built page>
        [--home <folder>] [--today <YYYY-MM-DD>] [--rule <kind> <pattern> <account>]
        [--draft <name>]

--home: use this empty folder as the home directory. The caller deletes it. --today: the day for
the dates of the Testbuch. Its last transaction is in the last full month before this day. The
default is the current day. The option does not change the clock of the server. --rule: add this
categorisation rule to the Testbuch, which has none (`add_rule`). Repeat the option for more rules.
--draft: add a draft with this name: a plan that pays the debts of the Testbuch in 2 years, as Claude
stores it after a goal in the chat. Its dates come from --today.

The script makes a temporary home directory with a new Testbuch (`create_demo_book`). It starts
the HTTP server of the page (`webui.start(HTTP_TOOLS, folder)`) for the folder. It prints one line
to stdout: a URL of the page with a token. Then it serves until stdin closes.

It reads and writes no book of the developer: HOME is the temporary directory, and
BEANCOUNT_BOOK is not set. It writes nothing into the folder of the page.

Exit code 0: stdin closed and the server stopped. 1: the server did not start. 2: usage error.
"""
from __future__ import annotations

import argparse
import asyncio
import logging
import os
import sys
import tempfile
from contextlib import nullcontext
from datetime import date, datetime, time, timezone
from pathlib import Path


async def serve(page: Path) -> None:
    from beancount_mcp import server, webui

    ui = await webui.start(server.HTTP_TOOLS, page)
    try:
        print(ui.new_url(), flush=True)
        # The parent process closes stdin when it has opened each page.
        await asyncio.get_running_loop().run_in_executor(None, sys.stdin.read)
    finally:
        await webui.stop()


def add_draft(name: str, today: date) -> None:
    """The draft of a debt plan for the Testbuch: the data of its 2 debts, then a calculated proposal.

    The functions behind `set_debt_data`, `plan_debt_payoff` and `save_plan_proposal`, with a fixed day.
    The text follows step 9 of the skill debt-plan.
    """
    from beancount_mcp import debt_plan_book, debts, plans, server

    book = server._book()
    for account, rate, payment in (("Liabilities:Bank:Kredit", "5,9", "285"),
                                   ("Liabilities:Kreditkarte", "13,5", "50")):
        debts.commit(book, debts.propose(book, account, rate, payment)["proposal_id"])
    # The whole saving amount: the Testbuch saves its special payments of the autumn, so its usual month
    # has no surplus.
    plan = debt_plan_book.plan_payoff(book, f"{today.year + 2}-12", surplus_share=100, saving_share=100,
                                      saving_accounts=["Assets:Bank:Sparkonto"], today=today)
    fields = plan.model_dump(mode="json", include=set(plans.Proposal.model_fields))
    plans.save_proposal(
        book, {"goal_kind": "schulden", "goal_text": "Ich will in 2 Jahren schuldenfrei sein.", **fields},
        f"{plan.message} Zuerst zahlt der Plan die Kreditkarte ab, weil sie mit 13,5\u00a0% den höchsten "
        "Zinssatz hat. Danach geht ihre Rate an den Kredit. Der Plan rechnet mit den Zahlen deines "
        "Haushaltsbuchs. Er ist keine Finanzberatung. Prüf die Beträge vor der Freigabe.",
        name=name, today=today, now=datetime.combine(today, time(9), timezone.utc))


def main(arguments: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="python tools/page_run_server.py")
    parser.add_argument("page", help="the folder of the built page")
    parser.add_argument("--home", help="an empty folder for the home directory")
    parser.add_argument("--today", type=date.fromisoformat, help="the day for the dates of the Testbuch")
    parser.add_argument("--rule", nargs=3, action="append", default=[], metavar=("KIND", "PATTERN", "ACCOUNT"),
                        help="a categorisation rule for the Testbuch")
    parser.add_argument("--draft", metavar="NAME", help="the name of a draft of a debt plan for the Testbuch")
    options = parser.parse_args(arguments)
    page = Path(options.page).resolve()
    if not (page / "index.html").is_file():
        print(f"{page} has no index.html. Give the folder of a built page.", file=sys.stderr)
        return 2
    home_folder = (nullcontext(str(Path(options.home).resolve())) if options.home
                   else tempfile.TemporaryDirectory(prefix="page-run-home-"))
    with home_folder as home:
        # The book location comes from HOME and BEANCOUNT_BOOK. Set them before the first import
        # of the server, so that no call reads the home directory of the developer.
        os.environ["HOME"] = home
        os.environ["USERPROFILE"] = home  # Path.home() on Windows
        os.environ.pop("BEANCOUNT_BOOK", None)
        # uvicorn and the MCP SDK log each start and each tool call to stderr. The check shows
        # only warnings and errors.
        logging.disable(logging.INFO)
        from beancount_mcp import server

        # The function of the tool create_demo_book. It saves the Testbuch as the book location in the
        # temporary home.
        server._create_demo_book(str(Path(home) / ".beancount" / "testbuch"), options.today)
        for rule in options.rule:
            server.add_rule(*rule)
        if options.draft:
            add_draft(options.draft, options.today or date.today())
        try:
            asyncio.run(serve(page))
        except RuntimeError as error:
            print(f"The server of the page did not start: {error}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
