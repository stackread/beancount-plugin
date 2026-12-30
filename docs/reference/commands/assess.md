# /beancount:assess

## What it does

`/beancount:assess` goes through your book and tells you what the numbers show: your largest categories, what
changed, what you spend in an average month, unusual expenses, and what's missing. It never estimates. If your data
isn't enough for a number, the report says what's missing instead.

<a id="when-to-reach-for-it"></a>

## When to use it

Type `/beancount:assess`, or ask Claude to check your book. It's for the big picture over several months. To look at one
topic first, add it: `/beancount:assess groceries`.

For today's numbers or for one question, use [`/beancount:status`](status.md).

<a id="prerequisites"></a>

## What you need

- A book with entries for at least one full month. A month is full when your entries cover it from the first to the last
  day.
- For the comparison of two months, two full months.
- For the monthly average, three full months.

## The report

| Part | How the plugin finds it |
| --- | --- |
| The time | The first and the last day with income or an expense. Everything in the report is about this time. |
| Where the money went | Each category with its share of all expenses, the largest first |
| What changed | The last two full months, compared category by category |
| Monthly average | Only from full months. The current month is on its own line. If you spend more than you earn, the report also says how many months your money lasts if nothing changes. |
| Worth a look | An expense of at least four times the usual amount of its category. The category needs at least four expenses. It can still be correct. |
| Gaps | Expenses without the name of a shop, expenses in a category whose name ends with "Misc", "Other" or "Uncategorized", more than one currency, or no income at all |

With income or expenses in more than one currency, the shares and the monthly average are missing, because the plugin
doesn't add up different currencies.

## Common questions

**Does the report find entries without a category?**

No. Entries that came from an import without a category aren't in the part about the gaps. Ask Claude: *which entries
have no category?*

## It's working if

- The report starts with the first and the last day of your data.
- It says what's missing when it can't give you a number.

## Where it fits

A check for any time, after you've imported a few months with [`/beancount:ingest`](ingest.md). It only reads your book.
When months are missing, import their statements and type `/beancount:assess` again.

For the curious, the [MCP tools](../mcp-tools.md) behind it:
[`assess_book`](../mcp-tools.md#assess_book).

Feature: [Let Claude check your book](../../guides/let-claude-check-your-book.md). Concept:
[why Beancount calculates and Claude doesn't](../../learn.md#beancount-and-the-plugin-check-and-calculate).
