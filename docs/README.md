# Documentation for end users

Keep your household book with Claude, for private persons and households: import bank statements and receipts, check
each entry, see where your money goes. Local files, checked by Beancount.

This page lists everything that you can do with the plugin. The plugin isn't for the books of a business or for a
project. For a short introduction, read the
[README of the repository](https://github.com/stackread/beancount-plugin#readme).

<a id="quick-start"></a>

## Get started

New here? [Get started](quick-start/claude-desktop.md) takes you from the install in the Claude desktop app to your
first bank statement in your book.

<a id="guides"></a>

## Features

You tell Claude in the chat what you want. The app „Haushaltsbuch“ (household book) shows your book in the browser.

- [Try it with a Testbuch](guides/try-the-plugin-with-a-testbuch.md): look around in an example book with made-up
  data, before you use your own.
- [Sort your bank files, and undo it](guides/sort-your-bank-files.md): your statements go into one folder for each
  account and year, your receipts and bills into another.
- [Import a bank statement](guides/import-a-bank-statement.md): all payments of a CSV, OFX or QFX file (file types for
  bank data) are in your book, without typing. The „Umsatzliste“ (list of payments) of
  [Bank Austria](guides/import-a-bank-statement.md#bank-austria) works too.
- [Add a receipt](guides/import-a-receipt.md): a photo or a PDF file becomes an entry in your book.
- [Tell Claude about a payment](guides/record-a-payment-in-your-own-words.md): one sentence is enough, for example
  for cash at the bakery.
- [Let the plugin remember your categories](guides/let-the-plugin-remember-your-categories.md): the next import
  suggests the same category for the same shop.
- [Ask Claude about your money](guides/ask-claude-about-your-money.md): get an answer from your book, or see
  your net worth and your latest changes.
- [See where your money goes](guides/see-where-your-money-goes.md): the app shows your spending by month and category,
  each account, each entry and your recurring payments.
- [See your key figures](guides/see-the-key-figures-of-your-book.md): find out if you spend less than you earn.
- [Let Claude check your book](guides/let-claude-check-your-book.md): get a report about your largest categories, what
  changed, unusual entries and missing data.
- [Plan to pay off debts](guides/create-a-plan-to-pay-off-debts.md): get a plan with the month in which your debts
  are paid, and make it your budget.
- [Undo a change](guides/undo-a-change.md): take back a wrong import or a wrong entry.
- [Choose the folder of your book](guides/use-a-different-directory.md): keep your book where you want it, for example
  in your documents.
- [Use it from your phone](guides/use-the-plugin-from-your-phone.md): there's a way that nobody has tested with the
  plugin yet. See how it should work, and what you can do without it.

<a id="learn"></a>

## How it works

Curious? [How it works](learn.md) explains the ideas behind the plugin: double-entry bookkeeping, what Beancount does,
what Claude does, and where your data is. You don't need it for any task.

## Reference

One entry for each command that you type in the chat:

- [`/beancount:onboarding`](reference/commands/onboarding.md): start your own book from a folder of bank files, or look at a
  Testbuch.
- [`/beancount:location`](reference/commands/location.md): see where your book is, or choose a different folder.
- [`/beancount:ingest`](reference/commands/ingest.md): put a statement, a receipt or a sentence into your book.
- [`/beancount:report`](reference/commands/report.md): open the app with your book in your browser.
- [`/beancount:status`](reference/commands/status.md): see your net worth and your latest changes, or ask a question.
- [`/beancount:assess`](reference/commands/assess.md): get a report about what changed and what's missing.
- [`/beancount:undo`](reference/commands/undo.md): undo a change, or the sort of your bank files.
- [`/beancount:inbox`](reference/commands/inbox.md): let Claude answer what you wrote on a draft of a plan.

<a id="advanced-how-the-plugin-works"></a>

## Advanced

These pages are for the curious. You don't need them to keep your book.

- [MCP tools](reference/mcp-tools.md): the functions of the plugin that Claude uses for you.
- [Environment variables](reference/environment.md): settings of your computer that change how the plugin works, for
  example `BEANCOUNT_BOOK`.

## Changelog

The [changelog](changelog.md) lists the changes of each release.
