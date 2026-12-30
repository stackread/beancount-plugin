# Tell Claude about a payment

<a id="record-a-payment-in-your-own-words"></a>

Paid cash at the bakery? Just tell Claude. It suggests an entry, you check it, and it's in your book. This is best for
cash and for everything else that's on no bank statement.

<a id="before-you-start"></a>

## What you need

- **A book.** You don't have one yet? See [Get started](../quick-start/claude-desktop.md).
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough.

## Steps

1. Type [`/beancount:ingest`](../reference/commands/ingest.md), a space and what happened. Name the amount, the shop
   or person, the day and how you paid:

   ```text
   /beancount:ingest I paid 12.40 EUR in cash at the bakery today
   ```

   You can put several payments into one message.
2. Check the entry that Claude shows: the date, the amount, the category, and the account that the money comes from.
3. Say yes, or tell Claude what to change. If you don't have a fitting account yet, for example for cash, Claude asks
   before it creates one.

   Claude tells you that the entry is saved.

<a id="result"></a>

Check the category before you say yes: the plugin can't change it when the entry is in your book.

### Money that comes back to you

You lent someone money, or you paid something that your employer pays back? Then it isn't your spending: you still have
this money, only someone else holds it. [How it works](../learn.md#money-that-comes-back-to-you) explains the idea.

1. Tell Claude who has the money:

   ```text
   /beancount:ingest I lent Alex 50 EUR from my current account today
   ```

2. Check the entry. The 50 EUR go to an account for Alex, not to a category of your spending. Then say yes.
3. When you want to know who still owes you money, ask:

   ```text
   Who still owes me money?
   ```

4. When the money is back, tell Claude. If it's on a bank statement, do this in the preview of the
   [import](import-a-bank-statement.md):

   ```text
   The 50 EUR from Alex are the money that I lent.
   ```

   The account for Alex is at zero again, and the money doesn't count as income.

Did Alex pay back only a part? Tell Claude which payment it belongs to. Claude can also write a friendly reminder, but you
send it yourself: Claude contacts nobody.

If you let Claude remember your categories in this import, it can also remember one for Alex. Then the next payment from
Alex goes to this account too. Tell Claude: "Remove the rule for Alex."

## Example

You write "I paid 12.40 EUR in cash at the bakery today". Your book has no account for cash yet, so Claude suggests one
and asks you. You say yes to the account and to the entry. Your book now has 12.40 EUR for groceries, paid in cash.

## If something goes wrong

**The payment is in the book twice**

You told Claude about a payment by card or bank transfer, and later it came again with the bank statement. The plugin
doesn't always notice this. It's easiest to leave such payments to the statement.
[Import a bank statement](import-a-bank-statement.md#if-something-goes-wrong) tells you what to do with one that you
already added.

**Your cash counts twice**

Claude usually counts money from the cash machine as spending, in the category „Bargeld“ (cash). If you also add
what you buy with it, the same money counts twice. Choose one way. To add each purchase, tell Claude: "I want to keep an
account for my cash. Put money from the cash machine there."

**You said yes to a wrong entry**

If it's the newest change, ask Claude to undo it, and tell it the payment again. If newer entries came after it, the
plugin often can't undo it. Then ask Claude for a correcting entry.

## Related features

- [Add a receipt](import-a-receipt.md): you have it on paper, and a photo is enough.
- [Import a bank statement](import-a-bank-statement.md): for all payments by card and bank transfer.
- [`/beancount:ingest`](../reference/commands/ingest.md): everything that the command can read.
