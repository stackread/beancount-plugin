# /beancount:undo

## What it does

`/beancount:undo` takes back a change to your book, or puts your bank files back after a sort. Nothing disappears from the
history: the undo is a new change, and the old one stays in the list.

<a id="when-to-reach-for-it"></a>

## When to use it

Type `/beancount:undo` when an import or an entry was wrong, and do it soon. Undo works best for your newest change. An
older one often can't go back while there are newer ones.

Claude shows you the latest changes and asks which one you mean. If you know the id of the change, its short code, add it:
`/beancount:undo 3f2a9c1`.

<a id="prerequisites"></a>

## What you need

- A book with at least one change. You can't undo the creation of the book itself.

<a id="the-revert"></a>

## The undo of a change

The plugin takes the change back and lets Beancount check your book. If something is wrong, the plugin puts everything
back, and your book is as it was before the undo.

One undo takes back one whole change:

- **An import:** all its entries go away at once, and the accounts and categories that it created. Rules that you saved
  with it stay, because they're a change of their own.
- **An approved plan:** your budget is as it was before the approval, and the draft of the plan doesn't come back.
  If it was your first plan, you have no budget again.
- **An undo:** the change that you took back is in your book again.

An older change often needs more than one undo. The feature page has the list of
[what you can undo](../../guides/undo-a-change.md#what-you-can-undo) and the way to
[an older change](../../guides/undo-a-change.md#undo-an-older-change).

## The undo of a sort

If [`/beancount:onboarding`](onboarding.md) sorted your bank files, Claude offers to undo this first. You can also write
„Mach das Sortieren rückgängig“ (undo the sorting).

The files go back to their old place, and the folders of the sort go away when they're empty. The entries in your book
stay. Claude names each file that can't go back.
[Sort your bank files, and undo it](../../guides/sort-your-bank-files.md#when-a-file-doesnt-go-back) has the reasons.

## It's working if

- Claude tells you the id of the new change. In the list of changes, it's called `Revert` with the name of the old one.
- [`/beancount:status`](status.md) shows the numbers without the change.
- After the undo of a sort, Claude says how many files are back.

## Where it fits

A command for the moment when something went wrong, usually right after [`/beancount:ingest`](ingest.md).

For the curious, the [MCP tools](../mcp-tools.md) behind it:
[`history`](../mcp-tools.md#history), [`revert`](../mcp-tools.md#revert),
[`book_status`](../mcp-tools.md#book_status), [`undo_sort`](../mcp-tools.md#undo_sort).

Features: [Undo a change](../../guides/undo-a-change.md),
[Sort your bank files, and undo it](../../guides/sort-your-bank-files.md). Concept:
[the history of your book](../../learn.md#the-history-of-your-book).
