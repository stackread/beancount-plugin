"""Serve a built page "Haushaltsbuch" with a new Testbuch, for tools/check_page_run.mjs and
tools/app_pictures.mjs.

Usage, from the root directory of the repository:

    uv run --project plugin python tools/page_run_server.py <folder of the built page>
        [--home <folder>] [--today <YYYY-MM-DD>] [--rule <kind> <pattern> <account>]

--home: use this empty folder as the home directory. The caller deletes it. --today: the day for
the dates of the Testbuch. Its last transaction is in the last full month before this day. The
default is the current day. The option does not change the clock of the server. --rule: add this
categorisation rule to the Testbuch, which has none (`add_rule`). Repeat the option for more rules.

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
from datetime import date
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


def main(arguments: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="python tools/page_run_server.py")
    parser.add_argument("page", help="the folder of the built page")
    parser.add_argument("--home", help="an empty folder for the home directory")
    parser.add_argument("--today", type=date.fromisoformat, help="the day for the dates of the Testbuch")
    parser.add_argument("--rule", nargs=3, action="append", default=[], metavar=("KIND", "PATTERN", "ACCOUNT"),
                        help="a categorisation rule for the Testbuch")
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
        try:
            asyncio.run(serve(page))
        except RuntimeError as error:
            print(f"The server of the page did not start: {error}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
