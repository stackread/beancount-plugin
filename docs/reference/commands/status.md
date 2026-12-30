# /beancount:status

## What it does

`/beancount:status` shows the net worth, the net income of the year to date, the number of
accounts and the recent changes of the book. With a question, it answers the question from the
book.

## When to reach for it

Type `/beancount:status [question]`, for example `/beancount:status how much did I spend on
food?`. Use this for a short look at the book in the chat. For the book in the browser, use
[`/beancount:report`](report.md). For a document, use `/beancount:report excel`. For trends and
gaps, use [`/beancount:assess`](assess.md).

## Prerequisites

- A book. Without a book, Claude tells you to type [`/beancount:onboarding`](onboarding.md).

## The summary

Claude shows:

- the name, the location and the currency of the book,
- the number of accounts,
- the net worth (assets and liabilities),
- the net income from 1 January to today,
- each amount that is not in the net worth or in the net income, with its account and its currency,
- the last five changes.

An amount is not in these totals when the book has no price for it in the currency of the book.
Without such an amount, Claude does not mention this.

For a question about the book, Beancount calculates the numbers, not Claude.

## It's working if

- The summary shows the location that you selected.
- The last import or entry is in the list of recent changes.

## Where it fits

A check that runs often, for example after each [`/beancount:ingest`](ingest.md).

Details for the curious (MCP tools): [`book_status`](../mcp-tools.md#book_status),
[`run_query`](../mcp-tools.md#run_query),
[`balances`](../mcp-tools.md#balances).

Concept: [Beancount does the bookkeeping, not the LLM](../../learn.md#beancount-does-the-bookkeeping-not-the-llm).
