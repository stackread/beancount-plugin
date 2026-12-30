# Let Claude check your book

You've recorded a few months and want to know what the numbers tell you. Claude goes through your whole book and gives you
a report: where most of your money goes, what changed, which expenses stand out, and what's missing in your data.

## What you need

- Your book with entries for at least one full month. The comparison of two months needs two full months, and the monthly
  average needs three.
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough. It has almost two years of entries.

## Steps

1. Type the command:

   ```text
   /beancount:assess
   ```

   Is there something that you care about most? Add it: `/beancount:assess groceries`.
2. Read the report. It starts with the first and the last day of your data, because everything in it is about this time.

   | Part of the report | What it tells you |
   | --- | --- |
   | Where the money went | Your largest categories and their share of all expenses |
   | What changed | The categories that went up or down the most between your last two full months |
   | Monthly average | What you spend in an average month, from full months only |
   | Worth a look | Expenses that are at least four times as high as usual in their category |
   | Gaps | What's missing in your data, for example expenses without the name of a shop |

3. Ask about anything that surprises you, in the same chat:

   ```text
   Which payments are behind the change in eating out?
   ```

The report only reads your book. It changes nothing. It also gives no tax advice and doesn't tell you what to do with
your money.

## Example

You make a Testbuch in December 2026 and type `/beancount:assess`. The report covers 2 January 2025 to 30 November 2026.
The rent is the largest category with 29.3 % of all expenses, then groceries and drugstore with 24.4 %. From October to
November, eating out went up from 64.04 EUR to 151.39 EUR. An average month costs 3,436.94 EUR. No expense stands out, but
54 expenses have no shop name.

## If something goes wrong

**The report has no monthly average**

There are two usual reasons:

- **You don't have three full months yet.** A month is full when your entries cover it from the first to the last day. So
  the first month often doesn't count. The last one counts as soon as you have an entry on its last day or later. Claude
  doesn't guess: it tells you what's missing.
- **You have income or expenses in more than one currency.** The plugin doesn't add up different currencies. Then the shares
  of the categories are missing too.

**An expense is under "Worth a look", but it's correct**

That's fine. The report only says that the amount is unusually high for its category. A big family dinner shows up there
too. You don't have to do anything.

**I want to know which entries have no category**

The part about the gaps doesn't count the entries that came from an import without a category. Ask for them:

```text
Which entries have no category?
```

[Let the plugin remember your categories](let-the-plugin-remember-your-categories.md) shows how the next import does
better, and what you can do about old entries.

## Related features

- [Ask Claude about your money](ask-claude-about-your-money.md): get a quick answer to one question.
- [Create a plan to pay off debts](create-a-plan-to-pay-off-debts.md): turn what you found into a plan.
- [`/beancount:assess`](../reference/commands/assess.md): everything about this command.
