# /beancount:report

## What it does

`/beancount:report` opens the page "Haushaltsbuch" with your book in the browser of your
computer. The page has no balance sheet for a date and no income statement for a period: ask Claude
in the chat for these figures.

## When to reach for it

Type `/beancount:report` to open the page. Use the page to browse the book. For a short answer in
the chat, use [`/beancount:status`](status.md).

## Prerequisites

- A book with transactions. Import them with [`/beancount:ingest`](ingest.md).
- A browser on the computer that runs the Claude desktop app.

## The page

The page has the budget overview "Übersicht", the key figures "Kennzahlen", the report
"Jahresbericht", the accounts with their balances "Kontenplan", the list of all entries
"Journal", the events "Ereignisse", the list "Regeln", the page "Allgemein" and the list
"Daueraufträge" of your book. See
[The page in the browser](../../learn.md#the-page-in-the-browser).

- The page reads the book. To change the book, use the chat. In the section "Plan", you can
  write a message for Claude, approve a draft and undo the approval: see
  [The page in the browser](../../learn.md#the-page-in-the-browser).
- The page shows a change of the book after some seconds. You do not load it again.
- The page works while the Claude desktop app runs. After that, it shows the message
  "Die Verbindung zum Buch ist unterbrochen". Then type `/beancount:report` again.
- If the browser does not open, Claude gives you an address to open. The address works one time,
  for 10 minutes, on your computer only.

## The figures of a date or a period

Ask Claude in the chat, for example "Show me the balance sheet of 31 December 2026" or "What were
my income and my expenses from January to March 2026?". Claude reads the figures from your book,
and Beancount calculates them. The plugin makes no document of them.

## Common questions

**Where is the Excel workbook?**

The plugin does not make an Excel workbook any more. With the word `excel`, the command opens the
page too. A workbook that you made before stays in `<book>/reports/`. For the figures of a
workbook, see [The figures of a date or a period](#the-figures-of-a-date-or-a-period).

**Where is the HTML report?**

The plugin does not make an HTML file any more. `/beancount:report` opens the page in the browser
instead. An HTML file that you made before stays in `<book>/reports/`.

## It's working if

- The browser shows the page "Haushaltsbuch", and Claude writes "Die Seite ist im Browser offen"
  with the name of your book.

## Where it fits

A command for any time, usually after [`/beancount:ingest`](ingest.md). For the trends and the
unusual entries, use [`/beancount:assess`](assess.md).

Details for the curious (MCP tools): [`book_status`](../mcp-tools.md#book_status),
[`open_ui`](../mcp-tools.md#open_ui), [`run_query`](../mcp-tools.md#run_query),
[`balances`](../mcp-tools.md#balances).

Concept: [Beancount does the bookkeeping, not the LLM](../../learn.md#beancount-does-the-bookkeeping-not-the-llm).
