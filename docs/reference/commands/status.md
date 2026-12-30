# /beancount:status

## What it does

`/beancount:status` shows you in the chat how your book is doing: your net worth, your income minus your expenses this
year, and the latest changes. Add a question, and you get the answer to it instead.

<a id="when-to-reach-for-it"></a>

## When to use it

Type `/beancount:status` for a quick look, or with a question:

```text
/beancount:status How much did I spend on food?
```

You can also just ask Claude in your own words. To look around in your book, use [`/beancount:report`](report.md). For a
report on several months, use [`/beancount:assess`](assess.md).

<a id="prerequisites"></a>

## What you need

- A book. Without one, Claude tells you to type [`/beancount:onboarding`](onboarding.md).

## The summary

| What Claude shows | What it counts |
| --- | --- |
| Name, folder and currency of the book | The book that Claude is using right now |
| Number of accounts | Accounts and categories with at least one entry. An account that you haven't used yet doesn't count. |
| Net worth | What you have minus what you owe, up to today |
| Net income | Income minus expenses, from 1 January to today |
| Amounts that aren't in the totals | Each amount in another currency for which your book has no exchange rate |
| Latest changes | The last five changes of the book, the newest first |

The numbers come from Beancount, not from Claude.

## Common questions

**Why is an amount missing from my net worth?**

Your book has no exchange rate for its currency. Since such an amount would make the total wrong, the plugin leaves it out,
and Claude names it with its account.

**Why does the app show a different number of accounts?**

Under „Einstellungen“ (settings) > „Allgemein“ (general), the app counts every open account, also one without an entry.

## It's working if

- Claude names the folder where you expect your book.
- Your last import or entry is in the latest changes.

## Where it fits

A quick check that you can do often, for example after each [`/beancount:ingest`](ingest.md).

For the curious, the [MCP tools](../mcp-tools.md) behind it:
[`book_status`](../mcp-tools.md#book_status), [`run_query`](../mcp-tools.md#run_query),
[`balances`](../mcp-tools.md#balances).

Feature: [Ask Claude about your money](../../guides/ask-claude-about-your-money.md). Concept:
[why Beancount calculates and Claude doesn't](../../learn.md#beancount-and-the-plugin-check-and-calculate).
