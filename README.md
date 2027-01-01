# Beancount plugin for Claude

Keep track of your money by chatting with Claude. This plugin turns your bank statements, your receipts and a
sentence like "I paid 12.40 EUR at the bakery" into a household book on your own computer. It's for private persons
and households. It isn't for the books of a business or for a project.

**[Get started](docs/quick-start/claude-desktop.md)**: install the plugin in the Claude desktop app and import your
first bank statement. To look around first, use a [Testbuch](docs/guides/try-the-plugin-with-a-testbuch.md), an example
book with made-up data.

<a href="docs/images/app-yearly-report.png"><img src="docs/images/app-yearly-report.png" width="640" alt="The app in the browser, on the page „Jahresbericht 2026“: the note „Noch kein Budget“ with the link „Plan erstellen“, and a chart with one line for the spending of each month of the year"></a>

This is the app „Haushaltsbuch“ (household book) in your browser, with made-up data. At the top left, the app calls
itself "Beancount". Its labels are German: here you see what a household spent in each month („Ausgaben 2026 je Monat“).
The note „Noch kein Budget“ says that this household has no budget yet: a budget comes with a plan that you approve.

## What you can do

You type in the chat of the Claude desktop app, in your own language. Nothing goes into your book before you say yes.

**Import a bank statement.** Download the file from your bank, for example as CSV. Then give Claude its path with the
command [`/beancount:ingest`](docs/reference/commands/ingest.md):

```text
/beancount:ingest /Users/<you>/Downloads/november.csv
```

You get a summary with the period, the number of entries and a suggested category for the shops it knows from your
book. Change what doesn't fit and say yes. Then all entries are in your book.

**Record a payment.** Paid cash at the bakery? Just tell Claude:

```text
/beancount:ingest I paid 12.40 EUR in cash at the bakery today
```

You get one entry to check, with the date, the amount and the category.

**Ask where your money goes.** Ask about any month or category with
[`/beancount:status`](docs/reference/commands/status.md):

```text
/beancount:status How much did we spend on groceries and drugstore items in November?
```

You get the total from your book, for example 782.88 EUR for the household in the picture.

To see your book in the browser, type [`/beancount:report`](docs/reference/commands/report.md). Something went wrong?
[`/beancount:undo`](docs/reference/commands/undo.md) takes a change back. The
[documentation](https://stackread.github.io/beancount-plugin/) shows everything else, for example how to make a plan to
pay off debts.

Claude doesn't do the maths. [Beancount](https://github.com/beancount/beancount), a free bookkeeping program that
the plugin installs, checks each entry and calculates the totals.

## Where your data is

- **Stored on your computer:** your book. It's a folder of text files, and you choose where it is. The app in the
  browser gets its data only from your own computer.
- **Sent to Anthropic, the company that makes Claude:** what Claude reads to help you, as in every chat with Claude.
  For example: your messages, your receipts and PDF statements, the numbers from your book that answer a question, and
  a summary of each CSV file, with names and IBANs.

[How it works](docs/learn.md#what-goes-to-anthropic) has the details, also about your privacy settings at
Anthropic.

## For developers

- [Developer docs](dev/README.md): the architecture, the workflow, the install for development and the tests.
- [Contributing](CONTRIBUTING.md): how to report a problem and how to propose a change.
- [Working rules for agents](AGENTS.md): the rules for each agent that works in this repository.
- [Security policy](SECURITY.md): how to report a weakness.
- [Third-party licences](THIRD_PARTY_LICENSES.md): the licences of the packages and texts that the plugin uses.
