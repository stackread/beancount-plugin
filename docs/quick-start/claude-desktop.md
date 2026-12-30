# Get started

<a id="quick-start-claude-desktop-app"></a>

You download a statement from your bank, answer a few questions in the chat, and your payments are in your own
household book. This page takes you there, from the install to your first imported bank statement.

You don't need to know anything about bookkeeping, and you don't need a terminal.

<a id="before-you-start"></a>

## What you need

- **A computer with the Claude desktop app.** That's the program of Anthropic, the company that makes Claude. Get it
  from [claude.com/download](https://claude.com/download) and sign in. The plugin doesn't work on the website alone.
- **A paid Claude plan.** You use Cowork and the **Code** tab, and Anthropic offers them only on
  [paid plans](https://claude.com/pricing).
- **uv**, a small free helper program that starts the plugin. Claude installs it for you in the first part of the steps.
- **An internet connection.** The plugin downloads the rest itself at its first start.
- **A statement from your bank**, as a CSV, OFX or QFX file (file types for bank data). You find it in your online banking,
  often under "Export" or „Umsätze“ (payments). The „Umsatzliste“ (list of payments) of Bank Austria works too, as an
  `.xls` file.

No statement at hand? You can start with a [Testbuch](#look-around-with-a-testbuch), an example book with made-up data.

## Steps

You do the first two parts only once.

<a id="let-claude-install-uv"></a>

### Install uv

1. Open the Claude desktop app and select the **Code** tab.
2. Next to the message box, select **Local**, so that Claude works on your computer. Then choose a folder, for example
   `Documents`.
3. Send this message:

   ```text
   Install uv for the Beancount plugin
   ```

4. If Claude asks before it runs a command, select **Allow** (or **Approve**).

   At the end, Claude tells you that uv is installed.
5. Quit the Claude desktop app completely. It isn't enough to close the window:
   - On a Mac, press Cmd+Q.
   - On Windows, right-click the Claude icon in the taskbar and select **Quit**.
6. Open the Claude desktop app again. Only now can the plugin find uv.

That's all for uv. You don't need to do anything with it yourself.

<details markdown="1">
<summary>Rather install uv yourself? (needs a terminal)</summary>

On macOS or Linux:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

On Windows, in PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

`brew install uv`, `winget install --id astral-sh.uv -e` and `pipx install uv` work too. The
[site of uv](https://docs.astral.sh/uv/) has more ways. Then quit the Claude desktop app and open it again.

</details>

### Add the plugin

1. In the sidebar of the Claude desktop app, select **Plugins**. If your sidebar shows **Customize** instead, select
   **Customize**, then **Plugins**.
2. Select **Add**, then **Add marketplace**. A marketplace is a list of plugins. This one has only one.
3. Enter this address and confirm:

   ```text
   https://github.com/stackread/beancount-plugin
   ```

   The plugin `beancount` now appears beside the other plugins. If you don't see it, look under **Discover**.
4. Select `beancount`, then **Add** (or **Install**).

   The plugin is now saved to your Claude account.

Anthropic doesn't check plugins that you add with an address, so add only those that you trust. The
[source of this plugin](https://github.com/stackread/beancount-plugin) is public.

### Look around with a Testbuch

This part is optional. A Testbuch is a book of a made-up household with more than 1,000 entries. You can try
everything in it, and your own files stay as they are.

1. Start a new Cowork task: open a new conversation and select **Cowork** in the message box. If you don't see
   **Cowork**, read [Where to work](#where-to-work) first.
2. Send the command [`/beancount:onboarding`](../reference/commands/onboarding.md):

   ```text
   /beancount:onboarding
   ```

   The first time, the plugin needs about 30 seconds to start. If Claude asks whether it may use the plugin, allow it.
3. Claude asks how you want to start and shows numbered choices. Answer „Testbuch ansehen“ (look at the example book).
   The number is enough. Claude asks in German. If you'd rather go on in English, write that to Claude.

   Claude tells you the folder of the Testbuch and how many entries it has.
4. Claude asks if you want to continue in the app. Answer „App im Browser öffnen“ (open the app in the browser).

   Your browser shows the app „Haushaltsbuch“ (household book) with the numbers of the made-up household.

When you've seen enough, go on with your own statement. Your own book gets its own folder, and Claude works with that
one from then on.

### Import your first bank statement

1. Make a new folder for your bank files, for example `Bank` in `Documents`. Put your statement into it. You can add
   more: statements of several months or accounts, receipts and bills.
2. Start a new Cowork task: open a new conversation and select **Cowork** in the message box. If you don't see
   **Cowork**, read [Where to work](#where-to-work) first.
3. Send this command:

   ```text
   /beancount:onboarding
   ```

   The first time, the plugin needs about 30 seconds to start. If Claude asks whether it may use the plugin, allow it.
4. Claude asks how you want to start and shows numbered choices. Answer „Eigene Umsatzlisten
   übernehmen“ (import your own bank statements). The number is enough. Claude asks in German. If you'd rather go on in
   English, write that to Claude.
5. Claude asks for the folder. Copy its path (its exact place on your computer), paste it into the chat and send it.
   - On a Mac, right-click the folder in Finder, hold the Option key and select "Copy … as Pathname".
   - On Windows, right-click the folder in File Explorer and select "Copy as path". Delete the quotes around the path.

   Claude tells you what it found, for example how many statements and for which months. Nothing has changed yet.
6. Claude suggests a short name for each account, for example „Girokonto“ (current account). Say yes, or write the name
   that you want.
7. Claude shows how it would sort your files into folders. Choose one:
   - „Dateien sortieren“ (sort the files): statements go into `Umsatzlisten`, receipts and bills into `Belege`. No file
     gets a new name, and you can undo it.
   - „Dateien lassen, wo sie sind“ (leave the files where they are).

   Your book is now in the same folder as your bank files.
8. Claude suggests a „Kontenplan“ (the list of your accounts and categories) for a household. Answer „Kontenplan
   anlegen“ (create the list).
9. Claude shows a preview for each account: the months, the number of new entries and the rows that it skips. Compare it
   with your statement. If it's right, answer „Buchungen übernehmen“ (import the entries).

   Claude tells you how many entries are in your book.
10. Claude asks if you want to continue in the app. Answer „App im Browser öffnen“ (open the app in the browser).
11. In the app, select „Journal“ (the list of all entries) on the left.

    You see each payment of your statement, with its date, text and amount.

<a id="result"></a>

That's it: your first statement is in your book. The plugin stores your book on your computer. What
Claude reads to help you goes to Anthropic, as in every chat with Claude. [How it works](../learn.md#what-goes-to-anthropic) tells you more.

### Give your entries a category

Your entries don't have a category yet. The app shows them as „Unclassified“ (without a category), often with
„Expenses“ (money out) or „Income“ (money in) before it. You set categories in the chat, not in the app, and only while
Claude imports a statement: the plugin can't change the category of an entry that's already in your book. So let Claude
take the import back and do it once more, this time with categories:

1. In the same Cowork task, send this message:

   ```text
   Undo the imports of my bank statements, the newest first. Then import the same files again, one at a time, and ask me for the category of each shop or person.
   ```

2. Claude lists the shops and people of the statement and suggests categories. Tell it what to change, for example "Billa
   is groceries", and say yes.
3. Claude asks if it should remember your choices as rules. Say yes, and the next statement gets these categories by
   itself.

In the app, your entries now have their categories. With your next statement, you don't need this detour:
[Import a bank statement](../guides/import-a-bank-statement.md) asks for the categories right away.

## Example

Your folder `Bank` holds the statements of your current account for October and November, an electricity bill as a PDF
and a photo of a receipt.

Claude finds two statements, one PDF and one picture, and suggests the name „Girokonto“. You let it sort the files, so
the statements are now in `Umsatzlisten/Girokonto/2026` and the other two files in `Belege`. The preview says 12 new
entries from October to November 2026. You import them, open the app and find, for example, the groceries of 3 November
with „−54,20 €“ in the „Journal“.

The bill and the receipt aren't entries yet. To add them, see [Add a receipt](../guides/import-a-receipt.md).

## Where to work

Use Cowork for your book. It works in two other places too:

| What you see | What to do |
| --- | --- |
| **Chat** and **Cowork** in the message box | Select **Cowork**. The plugin doesn't run in **Chat**. |
| No **Chat** and **Cowork** in the message box | Your account has the new Claude, where both are one. The plugin isn't tested there yet. Use the **Code** tab, as in the next row. |
| The **Code** tab | Start a session, select **Local** and choose a folder, for example the one with your bank files. Then type the same commands. |

<a id="if-the-plugin-does-not-work"></a>

## If something goes wrong

**Claude doesn't know the command `/beancount:onboarding`**

1. Check that you're in Cowork and not in Chat. See [Where to work](#where-to-work).
2. Start a new Cowork task. A task that was open before you added the plugin doesn't know it.
3. Open **Plugins** as in [Add the plugin](#add-the-plugin) and look for `beancount` among your plugins. If you see a
   switch, turn it on.

**Claude says that the plugin or its tools aren't available**

The plugin hasn't started. Go through these points in order:

1. Is it the first start? Wait a minute, then start a new Cowork task and try again. The plugin is still downloading its
   parts.
2. Check your internet connection. The first start needs it.
3. In the **Code** tab, ask Claude "Is uv installed?". If it isn't, go back to [Install uv](#install-uv).
4. uv is there, but it still doesn't work? Quit the Claude desktop app completely, as in [Install uv](#install-uv), and
   open it again.
5. Try the same command in the **Code** tab. See [Where to work](#where-to-work).

**Claude doesn't find your folder, or doesn't want to read it**

- Copy the path again. On Windows, check that you deleted the quotes.
- Use a folder only for your bank files. Claude doesn't sort your whole home folder or a whole drive, and it reads at
  most 500 files at a time.

**Claude can't read your statement**

Your file is probably an Excel file. Apart from the „Umsatzliste“ of Bank Austria, the plugin can't read Excel files.
Download the statement from your bank again, as CSV. If your bank has only PDF files, go through the steps
anyway: Claude creates your book without an import. Then give it the PDF with
[`/beancount:ingest`](../reference/commands/ingest.md), and check each entry that it shows you.

**Your entries show a date where the name of the shop should be**

The plugin used the wrong column of your file. This can happen when the file has two columns with dates. Tell Claude
which column has the text, for example: "Undo the import and import the file again. The text is in the column
Buchungstext."

**The browser doesn't open**

Claude gives you an address. Open it soon, in the browser of the same computer.
[See where your money goes](../guides/see-where-your-money-goes.md#if-something-goes-wrong) tells you more about it.

**You want your files back where they were**

Write „Mach das Sortieren rückgängig“ (undo the sorting) in the chat. The entries stay in your book.
[Sort your bank files, and undo it](../guides/sort-your-bank-files.md#undo-the-sort) tells you which files can't go
back. To take back an import, see [Undo a change](../guides/undo-a-change.md).

## Get a new version

1. Open **Plugins** as in [Add the plugin](#add-the-plugin) and go to your plugins.
2. Select **Check for updates**. If the app then shows **Update**, select it.
3. Start a new Cowork task. It uses the new version.

If the app offers **Sync automatically** for this marketplace, you can turn it on. New versions then come by themselves.

You don't see **Check for updates**? Then you're probably looking at a plugin that was added with Claude Code in a
terminal. Add the plugin in the app as in [Add the plugin](#add-the-plugin).

The [changelog](../changelog.md) tells you what's new.

## Related features

- [Import a bank statement](../guides/import-a-bank-statement.md): add the statement of the next month.
- [Try it with a Testbuch](../guides/try-the-plugin-with-a-testbuch.md): try more commands with made-up data.
- [`/beancount:onboarding`](../reference/commands/onboarding.md): all questions and choices of the start.
