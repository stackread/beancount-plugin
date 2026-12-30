# Try it with a Testbuch

<a id="try-the-plugin-with-a-testbuch"></a>

You want to see what you get before you use your own money data? A Testbuch is an example book of a made-up family in
Austria: two adults, one child and a rented flat. Ask questions, import something, make mistakes. Your own book and
your own files stay as they are.

<a id="before-you-start"></a>

## What you need

- The plugin. To install it, follow [Get started](../quick-start/claude-desktop.md).
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).

## Steps

### Open the Testbuch

1. Do you already have your own book? Then send [`/beancount:location`](../reference/commands/location.md) and write
   down the folder that Claude shows. You need it on the way back.
2. Send the command [`/beancount:onboarding`](../reference/commands/onboarding.md):

   ```text
   /beancount:onboarding
   ```

3. Claude asks how you want to start. Answer „Testbuch ansehen“ (look at the example book).

   Claude tells you the folder and how many entries the Testbuch has. From now on, Claude works with the Testbuch.
4. Claude asks if you want to continue in the app. Answer „App im Browser öffnen“ (open the app in the browser).

   Your browser shows the app „Haushaltsbuch“ (household book) with the numbers of the made-up family.

### Try something

A few ideas for the chat:

| Send this | What you get |
| --- | --- |
| "How much did the family spend on groceries last month?" | An answer from the entries of the Testbuch |
| [`/beancount:status`](../reference/commands/status.md) | What the family owns and owes, and the latest changes |
| [`/beancount:assess`](../reference/commands/assess.md) | The largest categories, unusual entries and missing data |
| [`/beancount:report`](../reference/commands/report.md) | The app again, after you closed it |

The Testbuch ends with the last full month before the day you made it.

You can add entries too, and nothing is lost if one is wrong. Want to try an import? Tell Claude to put the statement on a
new account. [Import a bank statement](import-a-bank-statement.md#what-you-need) tells you why.

<a id="result"></a>

### Go back to your own book

Claude stays with the Testbuch until you change it. Pick the row that fits:

| Your own book | What to send |
| --- | --- |
| You don't have one yet | `/beancount:onboarding`, then answer „Eigene Umsatzlisten übernehmen“ (import your own bank statements) |
| It's in the folder that you wrote down | `/beancount:location`, a space and the folder, for example `/beancount:location /Users/<you>/Documents/Bank` |
| It's in the default folder, `.beancount/main` in your home folder | `/beancount:location default` |

Claude tells you the folder and whether there's a book in it. The Testbuch stays on your computer, so you can come back
to it.

## Example

You open the Testbuch in December 2026. Claude says that it has 1,110 entries, from January 2025 to November 2026. You
ask how much the family spent on groceries in November. The answer is 782.88 EUR, in the category
„Lebensmittel-Drogerie“ (groceries and drugstore).

Before that, you wrote down the folder of your own book: `/Users/<you>/Documents/Bank`. So you send
`/beancount:location /Users/<you>/Documents/Bank`, and Claude is back in your own book. It has no trace of the Testbuch.

## If something goes wrong

**Claude still shows the made-up family**

Claude is still working with the Testbuch. See [Go back to your own book](#go-back-to-your-own-book).

**Claude says that there's already a book in the folder**

You made a Testbuch before. Answer „Vorhandenes Haushaltsbuch verwenden“ (use the book that's there) to go on with it.
For a fresh one, answer „Anderen Ordner angeben“ (give a different folder) and write the full path of a new, empty
folder.

**Claude doesn't want to use the folder that you gave**

A Testbuch needs a new or empty folder, outside of your own book. The plugin never puts it over other files.

**Claude says that `BEANCOUNT_BOOK` is set**

This setting of your computer decides which book Claude uses, so you don't see the Testbuch. If you don't know the
setting, ask the person who set up your computer. [Environment variables](../reference/environment.md#beancount_book)
has the details.

## Related features

- [Sort your bank files, and undo it](sort-your-bank-files.md): start your own book with a tidy folder.
- [Choose the folder of your book](use-a-different-directory.md): change between two books, or move one.
- [`/beancount:onboarding`](../reference/commands/onboarding.md): all questions and choices of the start.
