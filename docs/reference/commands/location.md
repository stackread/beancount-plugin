# /beancount:location

## What it does

`/beancount:location` shows you the folder of your book, or tells Claude to use a different one.
It doesn't move or copy any file.

<a id="when-to-reach-for-it"></a>

## When to use it

Type `/beancount:location`, or say it in your own words, for example "keep my book in D:\finance\books". Use it when you
want to know where your book is, after you moved it, or to change between two books.

For a new book, use [`/beancount:onboarding`](onboarding.md).

## What you can add

| You type | What happens |
| --- | --- |
| `/beancount:location` | Claude tells you the folder, why it uses this one, and if there's a book in it. |
| `/beancount:location /Users/<you>/Documents/Bank` | Claude uses this folder from now on. If there's no book in it, Claude offers to create one. |
| `/beancount:location default` | Claude goes back to the default folder, `.beancount/main` in your home folder. |

The path must be the full one, from the start of the disk. A short one such as `Bank` doesn't work.

## The setting

The plugin remembers the folder in the file `.beancount/config.json` in your home folder. It counts at once, so you don't
have to start anything again.

One thing is stronger than this choice: the setting [`BEANCOUNT_BOOK`](../environment.md#beancount_book) of your
computer. If somebody has set it, Claude tells you.

## It's working if

- Claude names the new folder and says that there's a book in it.
- [`/beancount:status`](status.md) shows the numbers of the book in this folder.
- The app shows the folder under „Einstellungen“ (settings) > „Allgemein“ (general).

## Where it fits

A command for any time, but you rarely need it: [`/beancount:onboarding`](onboarding.md) already sets the folder when it
creates your book or a Testbuch.

For the curious, the [MCP tools](../mcp-tools.md) behind it:
[`book_location`](../mcp-tools.md#book_location), [`set_book_location`](../mcp-tools.md#set_book_location).

Feature: [Choose the folder of your book](../../guides/use-a-different-directory.md). Concept:
[where your data is](../../learn.md#location-of-your-data).
