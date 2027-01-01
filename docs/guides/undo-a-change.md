# Undo a change

You imported the wrong file, or an entry has the wrong amount? Take the change back, and your book is as it was before.
It works best right away, while the change is still the newest one.

<a id="before-you-start"></a>

## What you need

- A book with at least one change, for example an import or an entry.
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough. Tell Claude about a made-up payment and
  undo it.

## Steps

1. Type the command:

   ```text
   /beancount:undo
   ```

   Claude shows your latest changes, the newest one first. Each one has a short id, for example `3f2a9c1`. An import has
   the name of its file. Single entries all have the same name, so go by their order.
2. Tell Claude which change to undo:

   ```text
   Undo the newest change
   ```

   Claude tells you the new state of your book. The app shows it a few seconds later.

Nothing gets lost. The undo is a new change in the [history of your book](../learn.md#the-history-of-your-book), and the old
change stays in the list. You want it back? Undo the undo, before you change anything else.

### Undo an older change

The plugin can't always take back a change in the middle. New entries go one after the other into the same file, so a
newer entry blocks the undo of an older one. Work your way back from the newest change:

1. Type `/beancount:undo` and find the wrong change in the list.
2. Undo the newest change, then the one before it, until the wrong one is gone too. Claude can do this in one go:

   ```text
   Undo all changes one by one, the newest first. Stop after the import of umsaetze-oktober.csv.
   ```

3. Put the good changes back in: import the files again, and tell Claude about the single payments again.

Are there many good changes above the wrong one? Then leave everything as it is and ask Claude for an entry that corrects
the mistake.

### What you can undo

| Change | Can you undo it? |
| --- | --- |
| The newest change | Yes. |
| An older entry or import | Only when no newer entry or import came after it. |
| An older [rule](let-the-plugin-remember-your-categories.md) | Only when no newer rule came after it. |
| A new account or category | Only when no entry uses it and no account was added after it. |
| The approval of a [plan](create-a-plan-to-pay-off-debts.md) | Yes, also when you added entries after it, but only when you approved no newer plan after it. You can do it [in the app](create-a-plan-to-pay-off-debts.md#after-the-approval) too. |
| The sort of your bank files | Yes, in its own way: [undo the sort](sort-your-bank-files.md#undo-the-sort). |
| The first change, which made your book | No. |

<a id="result"></a>

## Example

You import `umsaetze-oktober.csv` and then `umsaetze-november.csv`. Now you see that the October file belongs to a
different account. You type `/beancount:undo` and ask for the October import. That doesn't work, because the November
import is newer.

So you ask Claude to undo the November import first, then the October import. Then you import both files again, this time
into the right accounts. Each payment is in your book once.

## If something goes wrong

**Claude says that it can't undo an older change**

A newer change is in the way. Your book is still the same. Follow [Undo an older change](#undo-an-older-change).

**The undo didn't work, and nothing changed**

The plugin checks your book after each undo. If something doesn't fit any more, it puts everything back. This happens,
for example, when you undo a new category that an entry already uses. Undo the entry first.

**I undid an import, but the plugin still suggests its categories**

You let Claude remember the categories, and that's a change of its own. It's directly above the import in the list. Undo
it too, or tell Claude which rule to remove.

**My draft of the plan didn't come back**

The undo of an approval brings back the budget from before the approval, not the draft. If it was your first plan,
you have no budget again. You want the plan back? Undo the undo.

## Related features

- [Import a bank statement](import-a-bank-statement.md): import the file again, this time the right way.
- [Tell Claude about a payment](record-a-payment-in-your-own-words.md): put a single payment back in.
- [`/beancount:undo`](../reference/commands/undo.md): what the command does.
