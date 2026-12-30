# Add a receipt

<a id="import-a-receipt"></a>

You have a receipt and want the purchase in your book. Give Claude a photo or a PDF file. Claude reads the shop, the
date and the total, you check them, and the plugin keeps a copy of the receipt.

<a id="before-you-start"></a>

## What you need

- **A book.** You don't have one yet? See [Get started](../quick-start/claude-desktop.md).
- **A photo or a PDF file of the receipt** on your computer, with at most 10 MB. A photo can be a JPEG, PNG,
  WebP, HEIC or HEIF file.
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough.

## Steps

1. [Copy the path of the file](import-a-bank-statement.md#copy-the-path-of-a-file), that is, its exact place on your
   computer.
2. Type [`/beancount:ingest`](../reference/commands/ingest.md) and a space, paste the path, and send the message:

   ```text
   /beancount:ingest /Users/<you>/Pictures/receipt.jpg
   ```

   You can also attach the photo to your message. We haven't tested this way. If Claude can't save the photo, give
   it the path.
3. If Claude asks how you paid, tell it, for example "with my credit card".
4. Check the shop, the date, the total and the category. Claude asks about each value that it can't read well. It
   doesn't guess the total.
5. Say yes, or tell Claude what to change. The category is important: the plugin can't change it when the entry is in
   your book.

   Claude tells you that the entry is saved.

<a id="result"></a>

The suggested entry has one category for the whole receipt. The copy of the receipt is
[on your computer](../learn.md#where-your-data-is), outside your book. It stays there when you undo the entry. To
read the receipt, Claude sends it to Anthropic, as in [every chat](../learn.md#what-goes-to-anthropic).

## Example

You bought a book for 24.90 EUR on 28 December and paid with your credit card. You give Claude the photo and say
"credit card". Claude suggests an entry for the bookstore: 24.90 EUR from your credit card, in the category for books.
You say yes. Your book has one new entry, and it knows which receipt belongs to it.

## If something goes wrong

**The purchase is in the book twice after the next bank statement**

The payment is on the receipt and on the statement of your account or card. The plugin doesn't notice that they are
the same. [Import a bank statement](import-a-bank-statement.md#if-something-goes-wrong) tells you how to leave the
payment out. If you import all your statements anyway, it's easiest to add only receipts for cash.

**Claude can't read the total or the date**

Take a new photo in good light, or tell Claude the value. If nobody gives a date, the entry gets today's date and a
mark that it's still to check. So look at the date before you say yes.

**Claude doesn't accept the file or can't read it**

The plugin takes only the file types above, and only from a folder that isn't hidden. Save the receipt as a JPEG or PNG
file, for example in `Downloads`, and try again. If Claude can't read a PDF file, send a photo.

**The receipt is in another currency**

You paid 30 USD, but your card is in euros. The plugin doesn't look up exchange rates. Tell Claude the rate from your
card statement.

## Related features

- [Import a bank statement](import-a-bank-statement.md): get all payments of a month at once.
- [Tell Claude about a payment](record-a-payment-in-your-own-words.md): no receipt? One sentence is enough.
- [`/beancount:ingest`](../reference/commands/ingest.md): everything that the command can read.
