# How it works

<a id="learn"></a>

Where is your money data, who does the maths, and can the AI get a number wrong? This page explains the ideas behind
the plugin. You don't need it for any task: for the steps, see the [Features](README.md#features).

## What the plugin does for you

You want to know where your money goes. Your bank shows you one account at a time, and a spreadsheet is a lot of
typing. The plugin keeps one book for all your accounts, and you keep it by chatting with Claude.

**Claude** is the AI that you write to. It understands your words, but an AI can get a number wrong. So the plugin works
with **[Beancount](https://github.com/beancount/beancount)**, a free bookkeeping program that checks every entry and does
the maths. And **you** decide what goes into your book.

[![How the plugin works. The Claude desktop app, the app in your browser, the plugin with Beancount and your book are on your computer. The Claude desktop app sends what Claude reads to Anthropic, for example your messages, receipts, PDF statements, the names, IBANs and totals of a bank file, and entries for an answer.](images/user-how-it-works.png)](images/user-how-it-works.png)

<a id="the-role-of-the-llm-a-translator"></a>

## What goes to Anthropic

The plugin stores your book on your computer. What Claude reads to help you goes to Anthropic, the company that makes
Claude, as in every chat with Claude:

- **Your messages,** also the ones that you write for Claude in the app.
- **The receipts and PDF statements** that you give to Claude.
- **A summary of each bank file** that the plugin reads for you, for example a CSV file (a file type for bank data). It has the names
  and IBANs (bank account numbers) of the shops and people, an example of the payment text, their totals, and the rows to check.
- **What the plugin finds in your folder** when you let it sort your bank files: the names of the files, the IBANs of your
  accounts and the period of each statement.
- **The numbers or entries from your book** that answer your question.

The app in the browser gets its data only from your own computer.

With a personal Claude account, you choose in the privacy settings if Anthropic may use your chats to train its models.
Anthropic explains
[how to change this setting](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings),
[when it uses your data for training](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training)
and [how long it stores your data](https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data).

## Who does what

### Claude understands you and suggests

You write "I paid 12.40 EUR in cash at the bakery". Claude turns this into an entry with a date, an amount and a category,
and shows it to you. Claude also reads your receipts and PDF statements, so check their amounts well.

For everything else, Claude asks the plugin to do the work, and tells you the result in plain words. The functions of the
plugin that Claude can use are called **MCP tools**. The [list of the MCP tools](reference/mcp-tools.md) is for the curious.

<a id="beancount-does-the-bookkeeping-not-the-llm"></a>

### Beancount and the plugin check and calculate

They work by fixed rules: the same input always gives the same result. Claude does none of these steps:

- **Read a bank file.** The plugin itself reads CSV, OFX and QFX files, all file types for bank data, and the „Umsatzliste“ (list of payments) of Bank
  Austria. Claude doesn't copy the rows, so it can't change an amount or a date.
- **Check.** Beancount checks each change of your book. If an amount doesn't add up or an account doesn't exist, nothing
  is saved.
- **Calculate.** Balances, totals and currency conversions come from Beancount.
- **Keep the history.** The plugin saves each change of your book.

For example, Claude wants to save the bakery with 12.40 EUR on one side and 12.00 EUR on the other. Beancount finds the
missing 0.40 EUR and refuses the entry. Your book stays as it was, and Claude tells you why.

<a id="the-book"></a>

## Your book

Your book is a folder of text files on your computer. You can open them with any text editor, and you don't depend on this
plugin to read them. The main file is `main.beancount`. You make the book with
[`/beancount:onboarding`](reference/commands/onboarding.md), and you
[choose its folder](guides/use-a-different-directory.md).

### Double-entry bookkeeping

Each entry in your book says two things: where the money comes from and where it goes. This is **double-entry
bookkeeping**. Both sides must have the same amount, so no euro gets lost, and a mistake shows at once.

In the Testbuch, the made-up family buys bread for 20.50 EUR. The money leaves the current account, „Giro“, and goes to
the category for groceries, „Lebensmittel-Drogerie“. Your accounts and your categories work the same way. That's why the
app shows both in one list, „Kontenplan“ (the list of your accounts).

<details>
<summary>What an entry looks like in the file</summary>

```beancount
2026-11-21 * "Bäckerei Exempel" "Brot und Gebäck"
  Expenses:Nahrung:Lebensmittel-Drogerie    20.50 EUR
  Assets:Bank:Giro                         -20.50 EUR
```

You don't type these lines. After the date, `*` means that the entry is fine, and `!` means that you still have to check
it. Then come the shop and a description. The two lines below are the two sides, and together they are zero.

The first word of an account tells you its kind:

| Kind | What it holds | Example in the Testbuch |
| --- | --- | --- |
| `Assets` | What you have | `Assets:Bank:Giro` |
| `Liabilities` | What you owe | `Liabilities:Kreditkarte` |
| `Income` | Where money comes from | `Income:Gehalt:Laufend` |
| `Expenses` | Where money goes | `Expenses:Wohnen:Miete` |
| `Equity` | What you had at the start of the book | `Equity:Opening-Balances` |

An entry can use an account only after it's opened in the book. Claude asks you before it opens a new one.

</details>

### Money that comes back to you

You lend Alex 50 EUR, or you pay for a train ticket that your employer pays back. That isn't spending: you still have
this money, only someone else holds it. So it goes to an account for Alex. When Alex pays you back, this account is at
zero again, and the money doesn't count as income.

[Tell Claude about a payment](guides/record-a-payment-in-your-own-words.md#money-that-comes-back-to-you) has the steps.

<a id="proposal-and-preview"></a>

## You see it before it's saved

Claude can choose a wrong category or misread a receipt. So you first get a **preview**: a suggestion that changes nothing
in your book. Only after your yes does the plugin save it. This is the way of a bank statement:

[![The way of a bank statement in seven steps: your bank file, the plugin reads it, Claude suggests categories, you check the preview, you say yes, Beancount checks, and the entries are in your book. If you want a change, Claude suggests again. If the check fails, your book stays as it was.](images/user-statement-to-book.png)](images/user-statement-to-book.png)

For example, your file for December has five payments. The preview shows the period, the five payments and a category for
each shop. You move the bookstore to a different category and say yes. The plugin saves all five entries as one change.

If the plugin or Claude isn't sure about something, the preview tells you. An entry that you still have to check is „Offen“
(open) in the „Journal“ (the list of all entries) of the app.

<a id="categorisation-rules"></a>

The plugin can remember your categories as rules for the next import, and what you choose in the preview always wins:
[Let the plugin remember your categories](guides/let-the-plugin-remember-your-categories.md).

<a id="git-history-and-undo"></a>

## The history of your book

The plugin saves each change of your book in a history: an import, a single entry, a new category, a rule. Each change has
a date, a short description and an id, for example `9115d82`.

When you undo a change, the plugin adds a new change that takes the old one back. Nothing disappears from the history. The
newest change is the easiest to undo. An older one often can't be undone while newer ones build on it, so start with the
newest. The steps are in [Undo a change](guides/undo-a-change.md).

### Make a backup

The history is no backup, because it's in the same folder as your book. Copy the whole folder to a second disk, or keep it
in a folder that iCloud Drive, OneDrive or Dropbox copies. The history is in the hidden folder `.git`, so copy the whole
folder and not single files. Your receipts are in [a different folder](#where-your-data-is). Copy it too.

<a id="the-page-in-the-browser"></a>

## The app and the chat

The app „Haushaltsbuch“ (household book) in your browser and the chat work with the same book, so you can use them side by
side. [See where your money goes](guides/see-where-your-money-goes.md) shows you the app and what it can change.

## Where the plugin works

The plugin runs on your computer, and the Claude desktop app starts it. Use it there in Cowork or in the **Code** tab. It
doesn't run in **Chat**, and it isn't tested in the new Claude, where Chat and Cowork are one.
[Get started](quick-start/claude-desktop.md#where-to-work) tells you what to select.

There's no tested way to [use it from your phone](guides/use-the-plugin-from-your-phone.md).

## What the plugin installs

The plugin brings its own copy of Beancount and of everything that Beancount needs. They are in the folder of the plugin
and don't change other programs on your computer. Do you already have Beancount? The plugin doesn't touch it, and both can
read the same book.

<details>
<summary>The names of the parts</summary>

- At the first start, the helper program uv downloads `beancount`, `beanquery`, `mcp`, `uvicorn`, `starlette`, `dulwich`
  and a few more packages. The file `plugin/pyproject.toml` has the full list with the versions.
- uv puts them into the folder `.venv` inside the folder of the plugin. It doesn't change the Python of your computer.
- `dulwich` writes the history in the format of git, a program that keeps versions of files. You don't have to install
  git. If you have it, it can read the history too.

</details>

<a id="location-of-your-data"></a>

## Where your data is

`~` means your home folder, for example `/Users/<you>` on a Mac or `C:\Users\<you>` on Windows. `<book>` is the folder of
your book. To see where it is, type [`/beancount:location`](reference/commands/location.md).

| What | Where |
| --- | --- |
| Your book with its history | The folder of your bank files, if you started with them. Otherwise `~/.beancount/main`, or [the folder that you chose](guides/use-a-different-directory.md). |
| Your bank files, after Claude [sorted them](guides/sort-your-bank-files.md) | `<book>/Umsatzlisten/<account>/<year>/` for statements, `<book>/Belege/` for receipts and bills |
| Copies of the receipts that you added | `~/.beancount/receipts/`, outside your book, so that its history stays small |
| Your plan, after you approved it | `<book>/plan.beancount` |
| Your rules | `<book>/rules.beancount` |
| A [Testbuch](guides/try-the-plugin-with-a-testbuch.md) | `~/.beancount/testbuch`, or the folder that you gave |
| Your name and the folder of your book | `~/.beancount/config.json` |

<details>
<summary>The working files of the plugin</summary>

| What | Where | In the history? |
| --- | --- | --- |
| The list for the undo of a [sort](guides/sort-your-bank-files.md) | `<book>/sortierung.json` | Yes |
| The previews of your last 50 imports, with the rows of the statements | `<book>/.git/beancount-imports/` | No |
| Drafts of a plan | `<book>/.plugin/plans/` | No |
| A copy of each approved plan, for the chart in „Aktiver Plan“ (active plan) | `<book>/.plugin/approved/` | No |
| The messages that you wrote for Claude in the app | `<book>/.plugin/tasks/` | No |
| A copy of a large book that loads faster | `<book>/.main.beancount.picklecache` | No |
| Excel files that an earlier version of the plugin made | `<book>/reports/` | No |

The history doesn't have your sorted bank files either.

</details>

On a Mac and on Linux, the plugin closes its folder `~/.beancount` and your book for the other users of the computer, each
time it starts. Only your user account can then open them (the modes are `0700` for folders and `0600` for files).

### Show hidden folders

A folder with a dot at the start of its name, such as `.beancount` or `.git`, is hidden. This is how you see it:

- **On a Mac:** in Finder, press Cmd+Shift+. (dot). Press it again to hide the folders.
- **On Windows 11:** in File Explorer, select **View** > **Show** > **Hidden items**.

It's easier to keep your book in a folder that you can see, for example in `Documents`. A backup of your documents then
includes it.
