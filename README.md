# Beancount plugin for Claude

Keep track of your money by chatting with Claude. This plugin turns your bank statements, your receipts and a
sentence like "I paid 12.40 EUR at the bakery" into a household book on your own computer. It's for private persons
and households. It isn't for the books of a business or for a project.

**[Get started](docs/quick-start/claude-desktop.md)**: install the plugin in the Claude desktop app and import your
first bank statement. To look around first, use a [Testbuch](docs/guides/try-the-plugin-with-a-testbuch.md), an example
book with made-up data.

<a href="docs/images/app-yearly-report.png"><img src="docs/images/app-yearly-report.png" width="640" alt="The app in the browser: a line chart with the spending of each month of a year, next to the budget"></a>

This is the app „Haushaltsbuch“ (household book) in your browser, with made-up data. Its labels are German: here you
see what a household spent in each month („Ausgegeben“), next to its budget.

## What you can do

You type in the chat of the Claude desktop app, in your own language. Nothing goes into your book before you say yes.

**Import a bank statement.** Download the file from your bank, for example as CSV, and give Claude its path:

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

**Ask where your money goes.** Ask about any month or category:

```text
/beancount:status How much did we spend on groceries and drugstore items in November?
```

You get the total from your book, for example 782.88 EUR for the household in the picture.

To see your book in the browser, type `/beancount:report`. Something went wrong? `/beancount:undo` takes a change
back. The [documentation](https://stackread.github.io/beancount-plugin/) shows everything else, for example how to
make a plan to pay off debts.

Claude doesn't do the maths. [Beancount](https://github.com/beancount/beancount), a free bookkeeping program that
the plugin installs, checks each entry and calculates the totals.

## Where your data is

- **Stored on your computer:** your book. It's a folder of text files, and you choose where it is. The app in the
  browser gets its data only from your own computer.
- **Sent to Anthropic, the company that makes Claude:** what Claude reads to help you, as in every chat with Claude.
  That's your messages, the receipts and PDF statements that you give it, and the answers of the plugin. For a CSV
  file, the answer is a summary: the names and IBANs of the shops and people, their totals and the rows to check.

With a personal Claude account, you choose in the privacy settings if Anthropic may use your chats to train its models.
Anthropic explains [how to change this setting](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings),
[when it uses your data for training](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training)
and [how long it stores your data](https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data).

## For developers

- [Developer docs](dev/README.md): the architecture, the workflow, the install for development and the tests.
- [Contributing](CONTRIBUTING.md): how to report a problem and how to propose a change.
- [Working rules for agents](AGENTS.md): the rules for each agent that works in this repository.
- [Security policy](SECURITY.md): how to report a weakness.
- [Third-party licences](THIRD_PARTY_LICENSES.md): the licences of the packages and texts that the plugin uses.
