# Ask Claude about your money

How much went to groceries last month? Do you spend more on holidays than last year? Ask Claude in your own words and
get the answer from your book. Claude looks the numbers up, and
[Beancount calculates them](../learn.md#beancount-and-the-plugin-check-and-calculate).

## What you need

- Your book with some entries, for example from an [imported bank statement](import-a-bank-statement.md).
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough.

## Steps

### Ask a question

1. Type [`/beancount:status`](../reference/commands/status.md) with your question:

   ```text
   /beancount:status How much did I spend on groceries last month?
   ```

   Claude answers with the amount from your book.
2. Ask the next question in the same chat. Now you don't need the command:

   ```text
   And the month before?
   ```

A question never changes your book.

### See how your book is doing

Type the command without a question:

```text
/beancount:status
```

Claude shows you what you have minus what you owe, what came in minus what you spent this year, and the latest changes
to your book. [The summary](../reference/commands/status.md#the-summary) explains each line.

## Example

These questions work in the Testbuch, and just as well in your own book. The answers come from a Testbuch made in
December 2026. In yours, the amounts can be different, because its dates always end with the last full month.

| You ask | The answer in the Testbuch |
| --- | --- |
| How much did I spend on groceries last month? | 782.88 EUR in November. Groceries and drugstore are one category there. |
| How much did I pay at the petrol station this year? | 1,824.63 EUR in 30 payments |
| How much is in my savings account? | 46,274.56 EUR |
| What was my biggest expense this year? | 1,280.85 EUR for a holiday flat in July |
| Did I spend more on holidays than last year? | Yes: 1,963.06 EUR, after 1,671.63 EUR the year before |
| Which payments come back every month? | For example the rent with 1,018.00 EUR, electricity with 72.00 EUR and the mobile phone with 34.80 EUR |
| What does a normal month look like? | 4,472.20 EUR come in and 3,636.82 EUR go out, including the payments for debts. This is the average of the last three months. Things that you don't pay every month aren't in it. |
| How much do I still owe? | 8,633.12 EUR for the loan and 408.82 EUR on the credit card |

## If something goes wrong

**The amount is lower than I expected**

Claude only knows what is in your book. Is the latest statement missing? Import it, then ask again. Entries without a
category can be the reason too, because they don't count for groceries or any other category. Ask: *which entries have
no category?*

**Claude says that an amount isn't in the net worth**

The amount is in another currency, and your book has no exchange rate for it. Claude names the amount and the account, so
you know what's missing from the total.

**Claude shows the wrong book**

After you tried the Testbuch, the plugin keeps using it until you go back.
[Try it with a Testbuch](try-the-plugin-with-a-testbuch.md#steps) shows how to do that.

## Related features

- [Let Claude check your book](let-claude-check-your-book.md): get a full report when you don't have one certain question.
- [See your key figures](see-the-key-figures-of-your-book.md): see your income and expenses as a chart in the app.
- [`/beancount:status`](../reference/commands/status.md): everything about this command.
