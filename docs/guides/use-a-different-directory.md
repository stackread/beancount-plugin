# Choose the folder of your book

<a id="use-a-different-folder-for-the-book"></a>

Your book is a normal folder on your computer, and you decide where it is: in your documents, on a second disk or in a
folder that you synchronize. You can move it later, or change between two books.

<a id="before-you-start"></a>

## What you need

- The plugin. To install it, follow [Get started](../quick-start/claude-desktop.md).
- The full path of the folder: its exact place on your computer, for example `/Users/<you>/Documents/Bank` or
  `C:\Users\<you>\Documents\Bank`. This is how you
  [copy it](import-a-bank-statement.md#copy-the-path-of-a-file).
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough.

## Steps

Pick the part that fits. Choose a folder that you can see in Finder or File Explorer, for example in `Documents`. The
default folder, `.beancount/main` in your home folder, is hidden.

### See where your book is

Send [`/beancount:location`](../reference/commands/location.md):

```text
/beancount:location
```

Claude shows the folder and tells you whether there's a book in it. In the app, you find the folder under
„Einstellungen“ (settings) > „Allgemein“ (general), in the line „Ort“ (place).

### Start a new book in your folder

1. Send [`/beancount:onboarding`](../reference/commands/onboarding.md) and answer „Eigene Umsatzlisten übernehmen“
   (import your own bank statements).
2. Claude asks for the folder with your bank files. Send its full path. Your book goes into the same folder.

   Claude tells you what it found there. Nothing has changed yet. Then it asks you about the names of your accounts, the
   sort and the import: [Get started](../quick-start/claude-desktop.md#import-your-first-bank-statement) shows each step.

An empty folder works too. Claude then asks what to do. Answer „Haushaltsbuch ohne Umsatzlisten anlegen“ (create the
book without bank statements).

### Move your book

`/beancount:location` tells Claude where to look. It doesn't move any file, so you move the folder yourself:

1. Send `/beancount:location` to see where your book is now.
2. In Finder or File Explorer, move the whole folder to its new place. Don't pick single files: the folder has a hidden
   part, `.git`, with the history of your book. You can't see your folder? This is how you
   [show hidden folders](../learn.md#show-hidden-folders).
3. Send `/beancount:location`, a space and the new full path:

   ```text
   /beancount:location /Users/<you>/Documents/Haushaltsbuch
   ```

   Claude says that there's a book. You can use it at once, with its full history.

<a id="result"></a>

### Use a book in a different folder

You have two books, or you come back from a Testbuch? Send `/beancount:location`, a space and the full path of the
folder. Your own words work too, for example "keep my book in D:\finance\books". Claude uses this book until you change
it again. The other book stays as it is.

### Go back to the default folder

Send this:

```text
/beancount:location default
```

Claude uses `.beancount/main` in your home folder again. The book in the other folder stays there.

## Example

Your book is in the hidden default folder, and you want to see it in your documents. You move the folder `main` to
`Documents` and rename it to `Haushaltsbuch`. Then you send `/beancount:location /Users/<you>/Documents/Haushaltsbuch`.
Claude answers that there's a book in the folder, and all your entries are there.

## If something goes wrong

**Claude says that there's no book in the folder**

Don't create a new one yet. Your book is where the file `main.beancount` is. Perhaps you gave the folder above it, or
you moved the book and Claude still looks at the old place. Send `/beancount:location` with the path of the right
folder.

**Claude doesn't accept the path**

The path is too short, for example only `Bank`, or it's the path of a file. Copy the full path of the folder.

**Claude still uses the old folder**

If Claude names `BEANCOUNT_BOOK`, this setting of your computer decides which folder Claude uses. Your choice
counts only after you remove the setting and start the Claude desktop app again. [Environment variables](../reference/environment.md#beancount_book) has the details.

## Related features

- [Try it with a Testbuch](try-the-plugin-with-a-testbuch.md): a second book with made-up data, to try things out.
- [Sort your bank files, and undo it](sort-your-bank-files.md): tidy the folder that holds your book.
- [`/beancount:location`](../reference/commands/location.md): all options of the command.
