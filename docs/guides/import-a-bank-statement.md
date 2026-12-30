# Import a bank statement

You have a statement from your bank and want all its payments in your book, without typing. The plugin reads the file,
Claude suggests a category for each shop, and you check them. Nothing goes into your book before you say yes.

<a id="before-you-start"></a>

## What you need

- **A book.** You don't have one yet? [Get started](../quick-start/claude-desktop.md) creates it together with your
  first import.
- **A statement from your bank as a file.** You find it in your online banking, often under "Export" or „Umsätze“
  (payments).

  - **CSV, OFX or QFX:** the plugin reads it. Follow the steps below.
  - **„Umsatzliste“ (list of payments) of Bank Austria, `.xls`:** the plugin reads it. See [Bank Austria](#bank-austria).
  - **PDF:** Claude reads it and shows you the entries. Check each one. Give Claude the same PDF only once, because the
    plugin doesn't notice entries that it already has from a PDF.
  - **Another Excel file:** the plugin can't read it. Download the statement as CSV.

- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough. Tell Claude to put the statement on a
  new account: the balances of the made-up accounts are fixed and don't fit your payments.

## Steps

1. Copy the path of the file, that is, its exact place on your computer. See
   [Copy the path of a file](#copy-the-path-of-a-file).
2. Type [`/beancount:ingest`](../reference/commands/ingest.md) and a space, paste the path, and send the message:

   ```text
   /beancount:ingest /Users/<you>/Downloads/statement-2026-12.csv
   ```

3. Check the account that Claude suggests for the statement, for example your current account. If it's the wrong one,
   tell Claude.
4. Look at the preview. Claude shows the period, the number of entries, what it isn't sure about, and each shop or
   person with a suggested category.

   Your book hasn't changed yet. [How it works](../learn.md#you-see-it-before-its-saved) tells you more about the preview.
5. Tell Claude the categories that are missing or wrong:

   ```text
   Billa is groceries, and the bookstore gets a new category for books.
   ```

   Do this now. The plugin can't change the category of an entry later, when it's in your book.
6. Say yes to the import. If it needs a new account or category, Claude asks before it creates it.

   Claude tells you how many entries are new, how many it skipped and how many still have no category.
7. Claude asks if it should remember your categories. Say yes, and the next statement gets them by itself. These are
   your [rules](let-the-plugin-remember-your-categories.md).

<a id="result"></a>

Your statements may overlap. The plugin skips each row that it already imported into the same account. Download the
same type of file each time, for example always CSV. The plugin only marks a row from another type as a possible repeat.

<a id="import-a-bank-austria-export"></a>

### Bank Austria

The plugin knows the „Umsatzliste“ of Bank Austria. Download it as an `.xls` file and follow the same steps. Two things
are different:

1. Keep the file name that the bank gives the file. It contains your IBAN (the number of your account), and the plugin
   uses it to tell you apart from the other side of each payment.
2. In the preview, ask Claude:

   ```text
   Which IBAN did you take as mine?
   ```

   If it isn't yours, or if Claude says that it can't tell, don't import the file. Download it again and keep its name.

### Copy the path of a file

On a Mac:

1. Find the file in Finder and right-click it.
2. Hold the Option key and select "Copy … as Pathname".

On Windows:

1. Find the file in File Explorer and right-click it. If you don't see the next item on Windows 11, select "Show more
   options" first.
2. Select "Copy as path".
3. Paste the path into your message and delete the quotes around it.

It works the same way for a folder.

## Example

Your file for December has five payments: the rent (−980.00 EUR), groceries at Billa (−54.20 EUR), the bakery
(−12.40 EUR), the bookstore (−24.90 EUR) and your salary (2,450.00 EUR). You tell Claude the five categories, with a
new one for books, and say yes to the import and to the question about remembering.

Later you download a file that starts in the middle of December. It has your salary again and a new payment at
Billa for 31.10 EUR. The plugin skips the salary, and Billa already has the category for groceries.

## If something goes wrong

**The preview shows dates where the names of the shops should be**

The plugin took the wrong column of your file. This can happen when the file has two columns with dates. Say no to the
import and tell Claude which column has the text, for example: "The text is in the column Buchungstext." If you
already imported the file, ask Claude to undo the import first.

**Claude marks many or all rows to check**

Your file leaves a question open. For example, 01/02/2026 can be a day in January or in February. Or all amounts have
the same sign, so it isn't clear if the money came in or went out. Tell Claude how it is, and ask it to read the file
again. If you import marked rows as they are, the app shows them as „Offen“ (still to check).

**An entry has the wrong category or none, and it's already in your book**

- The import is the newest change? Ask Claude: "Undo the last import, import the file again and ask me for the
  categories." If you also saved rules after it, they can stay.
- There are newer entries? The plugin often can't undo an older import then. Ask Claude for a correcting entry that
  moves the amount to the right category. Your book then has both entries.

**A payment is in the book twice**

You probably told Claude about it before, in a sentence or with a receipt. The plugin doesn't always notice this.
Look for such payments in the preview:

- The shop has only this payment on the statement? Tell Claude to leave it out, for example: "Skip the bookstore, I
  already added the receipt."
- The shop has more payments on the statement? Claude can leave out the shop, but often not a single payment. Import them
  all, and ask Claude for a correcting entry for the one that is there twice.

**All payments with PayPal or Klarna get the same category**

On your statement, they all come from the same company, although you paid different shops. Before you say yes to the
import, give Claude a rule with a word from the text of the payment, for example: "Put each payment with the text
Spotify into subscriptions." Then ask Claude to read the file again.

## Related features

- [Add a receipt](import-a-receipt.md): for a purchase that you have on paper.
- [Tell Claude about a payment](record-a-payment-in-your-own-words.md): for cash, which is on no statement.
- [Undo a change](undo-a-change.md): take back a wrong import.
- [`/beancount:ingest`](../reference/commands/ingest.md): everything that the command can read.
