# /beancount:onboarding

## What it does

`/beancount:onboarding` takes you through your first steps: from a folder of bank files to your own book, or straight
into a Testbuch with made-up data. No file of yours moves before you say yes.

<a id="when-to-reach-for-it"></a>

## When to use it

Type `/beancount:onboarding` when you start with the plugin. You can use it again to sort new bank files in the folder of
your book, or to start a second book in a different folder.

For a book that you already have in a different folder, use [`/beancount:location`](location.md). For one new statement,
use [`/beancount:ingest`](ingest.md).

<a id="prerequisites"></a>

## What you need

- The plugin. [Get started](../../quick-start/claude-desktop.md) shows you how to install it.
- For your own book: a folder with the files from your bank.

<a id="the-route"></a>

## The two ways

Claude asks one question at a time, and first of all this one: how do you want to start?

| Your answer | What you get | The steps |
| --- | --- | --- |
| „Eigene Umsatzlisten übernehmen“ (import your own bank statements) | Your own book, in the folder of your bank files | [Get started](../../quick-start/claude-desktop.md#import-your-first-bank-statement) |
| „Testbuch ansehen“ (look at the example book) | A book of a made-up family | [Try it with a Testbuch](../../guides/try-the-plugin-with-a-testbuch.md) |

At the end of both ways, Claude offers to open the app „Haushaltsbuch“ (household book) in your browser. You can also do
this later with [`/beancount:report`](report.md).

Claude asks in German. If you write in a different language, it goes on in yours.

### Your own book

Claude does this, step by step, and asks you before each change:

1. It looks through your folder and tells you what it found.
2. It suggests a short name for each bank account, for example „Girokonto“ (current account).
3. It shows how it would [sort your files](../../guides/sort-your-bank-files.md#what-moves-and-what-stays). You can also
   leave them where they are.
4. It creates your book in the same folder, in euros, with the name „Haushaltsbuch“. If the folder already has a book,
   Claude uses that one.
5. It suggests accounts and categories for a household. You can add some, leave some out, or go on without them.
6. It shows a preview for each bank account and imports the payments. They come in without a category.

<a id="undo-the-sort"></a>

To get your files back to their old place later, use [`/beancount:undo`](undo.md#the-undo-of-a-sort).

Want categories right away? Then Claude takes the import back and does it again, this time with your categories. See
[Give your entries a category](../../quick-start/claude-desktop.md#give-your-entries-a-category).

Claude doesn't import PDF files and photos here. Do that later with [`/beancount:ingest`](ingest.md).

If your folder is empty, you can give a different one, create the book without statements, or look at the Testbuch.

### The Testbuch

Claude creates it at once in `.beancount/testbuch` in your home folder and uses it from then on. Your own book stays as it
is. For a different folder, tell Claude which one. If there's already a book in the folder, for example an older Testbuch,
Claude asks if you want to use it.

## It's working if

- **Your own book:** Claude names the number of your entries and their months. The folder has the file
  `main.beancount`. After a sort, it also has the folders `Umsatzlisten` (statements) and `Belege` (receipts and bills).
- **The Testbuch:** Claude names its folder and its number of entries.
- The app opens in your browser and shows the book.

## Where it fits

The first command, and most people need it only once. After that, add new payments with [`/beancount:ingest`](ingest.md)
and look at your book with [`/beancount:report`](report.md).

For the curious, the [MCP tools](../mcp-tools.md) behind it:
[`book_location`](../mcp-tools.md#book_location), [`create_demo_book`](../mcp-tools.md#create_demo_book),
[`set_book_location`](../mcp-tools.md#set_book_location), [`scan_folder`](../mcp-tools.md#scan_folder),
[`propose_sort`](../mcp-tools.md#propose_sort), [`create_book`](../mcp-tools.md#create_book),
[`sort_files`](../mcp-tools.md#sort_files), [`undo_sort`](../mcp-tools.md#undo_sort),
[`starter_chart`](../mcp-tools.md#starter_chart), [`open_accounts`](../mcp-tools.md#open_accounts),
[`propose_transactions`](../mcp-tools.md#propose_transactions), [`commit_proposal`](../mcp-tools.md#commit_proposal),
[`book_status`](../mcp-tools.md#book_status), [`open_ui`](../mcp-tools.md#open_ui).

Features: [Sort your bank files, and undo it](../../guides/sort-your-bank-files.md),
[Try it with a Testbuch](../../guides/try-the-plugin-with-a-testbuch.md). Concept: [what a book is](../../learn.md#your-book).
