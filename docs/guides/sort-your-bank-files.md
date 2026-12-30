# Sort your bank files, and undo it

Is your folder full of downloads from your bank, bills and photos of receipts? Claude puts the statements into one
folder for each account and year, and the bills and receipts into another. You see the plan before any file moves, and
one sentence brings the files back.

## What you need

- The plugin. To install it, follow [Get started](../quick-start/claude-desktop.md).
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- A folder only for your bank files, for example `Bank` in `Documents`. It can have at most 500 files, and the
  files in its sub-folders count too.
- A book in the same folder. If there isn't one, Claude creates it before it sorts. Do you already have a book in a
  different folder? Put the files into that folder. Otherwise, you end up with two books.

Only want to try it? Make a copy of the folder and use the copy. Afterwards, go back to
[your own book](use-a-different-directory.md#use-a-book-in-a-different-folder).

## Steps

### Sort the files

1. Send the command [`/beancount:onboarding`](../reference/commands/onboarding.md):

   ```text
   /beancount:onboarding
   ```

2. Claude asks how you want to start. Answer „Eigene Umsatzlisten übernehmen“ (import your own bank statements).
3. Claude asks for the folder. Send its [full path](import-a-bank-statement.md#copy-the-path-of-a-file).

   Claude tells you what it found. Nothing has changed yet.
4. Claude suggests a short name for each account, for example „Girokonto“ (current account). Say yes, or write a
   different name. The account's folder gets this name.
5. Claude shows the plan: each new folder with its files, and the files that stay. Compare it with
   [What moves and what stays](#what-moves-and-what-stays).
6. Answer „Dateien sortieren“ (sort the files). To keep everything where it is, answer „Dateien lassen, wo sie sind“
   (leave the files where they are).

   Claude tells you how many files it sorted into how many folders.

Claude then goes on with your accounts and the import, as in
[Get started](../quick-start/claude-desktop.md#import-your-first-bank-statement). You only wanted to sort? Answer „Ohne
Kontenplan weitermachen“ (go on without the list of accounts), and skip each account that Claude wants to import.

### Do it again each month

Your book stays, and your new entries get their categories right away:

1. Put the new files into the same folder, not into a sub-folder, and sort them as above.
2. When Claude wants to import an account, leave it out, for example with „Girokonto auslassen“ (leave out the current
   account). This import doesn't ask you for categories.
3. Import each new statement from its new place with [`/beancount:ingest`](../reference/commands/ingest.md). This import
   asks for the categories:

   ```text
   /beancount:ingest /Users/<you>/Documents/Bank/Umsatzlisten/Girokonto/2026/umsaetze-dezember.csv
   ```

### What moves and what stays

| File | What happens |
| --- | --- |
| A statement as a CSV, OFX or QFX file (file types for bank data), or the `.xls` file of Bank Austria | It moves to `Umsatzlisten/<account>/<year>`. The year is that of the newest payment in the file. |
| A PDF file or a picture, also a statement as a PDF | It moves to `Belege` (receipts and bills). |
| Any other file, for example a different Excel file or a text file | It stays. |
| A file that's already in a sub-folder | It stays. |
| A hidden file, and the files of your book | They stay. |

No file gets a new name, and no file is overwritten or deleted. If one file can't move, none of them moves.

The sort also adds the file `sortierung.json` to the folder. It's the list for the way back, so don't delete it.

### Undo the sort

1. Send this sentence ("undo the sorting"):

   ```text
   Mach das Sortieren rückgängig
   ```

   [`/beancount:undo`](../reference/commands/undo.md) works too: Claude then offers the sort as the first change.
2. Read the answer. Claude tells you how many files are back, and names each file that stays.

The folders that the sort made go away when they're empty. Your book and its entries stay, also those from the sorted
files.

Claude takes back the latest sort of the book that you're using. If you sorted more than once, send the sentence again
for the sort before it.

### When a file doesn't go back

| Reason | What the undo does |
| --- | --- |
| You moved, renamed or deleted the file after the sort. | It leaves the file alone. The other files go back. |
| A different file with the same name is at the old place. | The sorted file stays in its new folder. |
| The file has a `:` or a `\` in its name. Finder on a Mac shows the `:` as `/`. | The file stays in its new folder. |
| `sortierung.json` is gone, or the folder has no book any more. | No file moves. |
| Claude is still working on a message that you wrote in the app. | No file moves. Try again when Claude is done. |

The undo works once for each sort. Files that stayed don't go back with a second try, so move them yourself.

## Example

Your folder `Bank` has nine files:

| Before | After the sort |
| --- | --- |
| `umsaetze-oktober.csv` | `Umsatzlisten/Girokonto/2026/umsaetze-oktober.csv` |
| `umsaetze-jahreswechsel.csv`, from 20 December 2025 to 8 January 2026 | `Umsatzlisten/Girokonto/2026/umsaetze-jahreswechsel.csv` |
| `kreditkarte-2026-10.csv` | `Umsatzlisten/Kreditkarte/2026/kreditkarte-2026-10.csv` |
| `stromrechnung.pdf`, `kontoauszug-september.pdf`, `kassenbon.jpg` | The same names in `Belege` |
| `haushalt.xlsx`, `notizen.txt`, `Alt/umsaetze-september.csv` | No change |

You send „Mach das Sortieren rückgängig“. All six files are back where they were, and `Umsatzlisten` and `Belege` are
gone.

## If something goes wrong

**Claude says that a file already exists in the new folder**

No file has moved. This happens, for example, when you
download a statement again that you've already sorted. Answer „Dateien lassen, wo sie
sind“, or rename the file that Claude names and let Claude sort again.

**Claude can't read a file, and it stays**

It's probably an Excel file or another format that the plugin doesn't know. Download the statement from your bank
again, as a CSV file.

**Claude doesn't want to sort your folder**

- **It's your whole home folder or a whole drive.** Move your bank files into a folder of their own and give Claude that
  one.
- **It has more than 500 files.** The files that Claude sorted before count too. Move old ones out of the folder of your
  book, for example `Umsatzlisten/Girokonto/2024`, into a different folder. Their entries stay in your book, but the undo
  of the sort can't bring these files back.

**Claude finds no sort to undo**

Perhaps you undid it already, or Claude is using a different book, for example a Testbuch. Send
[`/beancount:location`](../reference/commands/location.md) to see the folder. If it's the wrong one,
[go to the right book](use-a-different-directory.md#use-a-book-in-a-different-folder) and try again.

## Related features

- [Import a bank statement](import-a-bank-statement.md): put the payments of a sorted statement into your book.
- [Add a receipt](import-a-receipt.md): turn a file in `Belege` into an entry.
- [`/beancount:onboarding`](../reference/commands/onboarding.md) and
  [`/beancount:undo`](../reference/commands/undo.md): all options of the two commands.
