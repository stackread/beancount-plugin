# /beancount:report

## What it does

`/beancount:report` opens the app „Haushaltsbuch“ (household book) with your book in your browser. It doesn't make a file:
no PDF, no Excel workbook. You look at your book in the app, and you change it in the chat.

<a id="when-to-reach-for-it"></a>

## When to use it

Type `/beancount:report`, or ask Claude to open the app. Use it to see your spending by month and category, your
accounts, or a single entry.

For a short answer in the chat, use [`/beancount:status`](status.md).

<a id="prerequisites"></a>

## What you need

- A book with entries. If it's still empty, Claude tells you to import something with [`/beancount:ingest`](ingest.md).
- A browser on the computer on which the Claude desktop app runs.

<a id="the-page"></a>

## The app

[See where your money goes](../../guides/see-where-your-money-goes.md) shows you every page of the app. This is good to
know when you open it:

- The app works as long as the Claude desktop app runs. After that, it says „Die Verbindung zum Buch ist unterbrochen“ (the
  connection to the book is lost). Start the Claude desktop app and type `/beancount:report` again.
- When you change something in the chat, the app shows it after a few seconds.
- If no browser opens, Claude gives you [an address](../../guides/see-where-your-money-goes.md#if-something-goes-wrong).

## The figures of a date or a period

The app has no list of what you own and owe on a certain day, and no list of all your income and expenses for a period.
Ask Claude in the chat:

```text
What did I own and owe on 31 December 2026?
```

```text
What were my income and my expenses from January to March 2026?
```

Beancount calculates these figures from your book. An amount in another currency without an exchange rate isn't in the
total, and Claude names it.

## Common questions

**Where is the Excel workbook?**

The plugin doesn't make one any more. If you add the word `excel` to the command, it opens the app too. Workbooks that you made with an earlier
version are still in the folder `reports` of your book.

**Where is the HTML report?**

The app has replaced it. HTML files that you made with an earlier version are still in the folder `reports` too.

## It's working if

- Your browser shows the app, and Claude writes „Die Seite ist im Browser offen“ (the page is open in the browser) with
  the name of your book.

## Where it fits

A command for any time, usually after an import with [`/beancount:ingest`](ingest.md). To let Claude look for trends and
unusual expenses, use [`/beancount:assess`](assess.md).

For the curious, the [MCP tools](../mcp-tools.md) behind it:
[`book_status`](../mcp-tools.md#book_status), [`open_ui`](../mcp-tools.md#open_ui),
[`run_query`](../mcp-tools.md#run_query), [`balances`](../mcp-tools.md#balances).

Features: [See where your money goes](../../guides/see-where-your-money-goes.md),
[See your key figures](../../guides/see-the-key-figures-of-your-book.md). Concept:
[why Beancount calculates and Claude doesn't](../../learn.md#beancount-and-the-plugin-check-and-calculate).
