# /beancount:ingest

## What it does

`/beancount:ingest` puts payments into your book: from a bank statement, from a receipt, or from a sentence that you
write. The plugin itself reads a statement as a CSV, OFX or QFX file (file types for bank data), so Claude can't
mix up an amount.

<a id="when-to-reach-for-it"></a>

## When to use it

Type `/beancount:ingest` with a file or a sentence, or just give Claude the statement or the receipt. Without either,
Claude asks what you want to import. Use it for every new statement, receipt or payment.

For a whole folder of statements that you want to sort too, use [`/beancount:onboarding`](onboarding.md).

<a id="prerequisites"></a>

## What you need

- A book. [`/beancount:onboarding`](onboarding.md) creates it.
- For a file: its full path, that is, its exact place on your computer. This is how you
  [copy it](../../guides/import-a-bank-statement.md#copy-the-path-of-a-file).

## What you can import

| What you give | Who reads it | The steps |
| --- | --- | --- |
| A statement as a CSV, OFX or QFX file, or the „Umsatzliste“ (list of payments) of Bank Austria as an `.xls` file | The plugin | [Import a bank statement](../../guides/import-a-bank-statement.md) |
| A photo or a PDF file of a receipt | Claude | [Add a receipt](../../guides/import-a-receipt.md) |
| A sentence, for example "I paid 12.40 EUR at the bakery" | Claude | [Tell Claude about a payment](../../guides/record-a-payment-in-your-own-words.md) |
| A statement as a PDF, QIF or JSON file | Claude. Check each entry, and import such a file only once: the plugin doesn't notice entries that it already has from it. | The same as for a sentence |

Whatever you give, Claude shows you a preview first. Your book changes only after you agree.

<a id="the-statement-import"></a>

### A statement

A statement goes into your book as one change, however many payments it has. The plugin skips each row that it already
imported into the same account from the same type of file.

The plugin suggests a category for each shop or person, and Claude tells you where it comes from:

| Source | Meaning |
| --- | --- |
| Rule | You have a [rule](../../guides/let-the-plugin-remember-your-categories.md) for this shop. A rule comes first. |
| Earlier payments | All earlier payments to this shop have this category. |
| Not clear | Earlier payments have different categories, so the plugin suggests none. Claude asks you. |
| None | The shop is new. Without your answer, the payment comes in without a category. |

If your statement has the bank account number (IBAN) of the other side, the plugin tells shops and people apart by this
number. Their names are often spelled differently from month to month.

If you chose categories yourself, Claude asks once if it should save them as rules for the next imports.

<a id="the-receipt-import"></a>

### A receipt

The plugin keeps a copy of the photo or the PDF file outside your book. If Claude isn't sure about a value, it doesn't
fill it in but asks you. Without a readable date, the entry gets today's date and a mark that it's still to check.

## Common questions

**Does the import copy my statement into the book?**

No. The plugin reads the file where it is, and the file stays there. In versions before 0.3.0, this was different. See
the [changelog](../../changelog.md).

**Can I change the category later?**

No, the plugin can't change the category of an entry that's in your book. So choose the categories in the preview.
[Let the plugin remember your categories](../../guides/let-the-plugin-remember-your-categories.md#if-something-goes-wrong)
tells you what you can do when you notice it later.

## It's working if

- Claude tells you how many entries are new, how many rows it skipped and how many entries still have no category.
- [`/beancount:status`](status.md) shows the import in the latest changes.
- In the app, „Journal“ (all entries) has the new entries. The ones that you still have to check are „Offen“ (open).

## Where it fits

The command that you use most: first [`/beancount:onboarding`](onboarding.md) once, then `/beancount:ingest` for each new
statement, then [`/beancount:report`](report.md) or [`/beancount:assess`](assess.md) to see the result. If an import was
wrong, take it back with [`/beancount:undo`](undo.md) before you import something else.

For the curious, the [MCP tools](../mcp-tools.md) behind it:
[`propose_transactions`](../mcp-tools.md#propose_transactions), [`commit_proposal`](../mcp-tools.md#commit_proposal),
[`stage_receipt`](../mcp-tools.md#stage_receipt),
[`propose_receipt_transaction`](../mcp-tools.md#propose_receipt_transaction),
[`add_transactions`](../mcp-tools.md#add_transactions), [`open_accounts`](../mcp-tools.md#open_accounts),
[`add_rule`](../mcp-tools.md#add_rule).

Feature: [Import a bank statement](../../guides/import-a-bank-statement.md). Concepts:
[why the plugin reads the statement and Claude doesn't](../../learn.md#beancount-and-the-plugin-check-and-calculate),
[the preview](../../learn.md#you-see-it-before-its-saved).
