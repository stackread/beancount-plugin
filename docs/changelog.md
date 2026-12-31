# Changelog

The changes of the plugin that you can see, for each release. The newest release is first.

## Unreleased

## 0.6.1 - 2026-12-31

### Fixed

- After an undo, only you can read the files of your book, as after each other change. Before, the plugin set these file
  rights again at its next start.

## 0.6.0 - 2026-12-30

### Added

- You can tell Claude about money that comes back to you, for example "I lent a friend 50 euro" or
  "my employer pays this back". Claude records the open amount and closes it when the money comes back.
  When the match is not clear, Claude asks. Claude can write a reminder for you to send.
  See [Money that comes back to you](learn.md#money-that-comes-back-to-you).
- The documentation has a page about the app „Haushaltsbuch“:
  [See where your money goes](guides/see-where-your-money-goes.md).
- Three new pages show how Claude helps you with your book:
  [Let the plugin remember your categories](guides/let-the-plugin-remember-your-categories.md),
  [Ask Claude about your money](guides/ask-claude-about-your-money.md) and
  [Let Claude check your book](guides/let-claude-check-your-book.md).
- A new page tells you what happens when you
  [sort your bank files](guides/sort-your-bank-files.md): what moves, what stays and how you undo it.

### Changed

- Changes inside the plugin. Nothing that you see is different.
- The README, the documentation and the marketplace say who the plugin is for: private persons and
  households. It is not for the books of a business or for a project.
- The examples that Claude reads fit a household, for example salary, rent and groceries. The rule
  for customer invoices is gone. The invoices in your book stay as they are.
- [`/beancount:status`](reference/commands/status.md) names each amount that has no price in the
  currency of your book, with its account and its currency. These amounts are not in the net worth
  or the net income. The totals do not change.
- The docs site has a new look: it now looks like the app. All addresses stay the same.
- The README is new. It shows a picture of the app, what you can do with the plugin, and where your data is. "Get
  started" takes you step by step from the install to your first bank statement in the book.
- The documentation starts with a list of everything that you can do with the plugin. See the
  [start page](README.md).
- The pages about a [bank statement](guides/import-a-bank-statement.md), a [receipt](guides/import-a-receipt.md), a
  [payment in your own words](guides/record-a-payment-in-your-own-words.md),
  [a plan to pay off debts](guides/create-a-plan-to-pay-off-debts.md) and [undo](guides/undo-a-change.md) tell you what
  to do when something goes wrong. The page for Bank Austria is now a part of the first one.
- [See your key figures](guides/see-the-key-figures-of-your-book.md) explains each card in one table.
- [Use it from your phone](guides/use-the-plugin-from-your-phone.md) describes a new way, which is not tested yet.
- The page "Learn" is now [How it works](learn.md). It is shorter, and two pictures show what is on your computer, what goes
  to Anthropic, and how a bank statement gets into your book.
- The pages about the commands are in plain words and link to the pages with the steps. They and the page about the
  [MCP tools](reference/mcp-tools.md) have corrections, for example about
  [what you can undo](reference/commands/undo.md#the-undo-of-a-change).
- The marketplace, the plugin and the documentation now describe the plugin with the same words.

### Removed

- Breaking: the Excel workbook of `/beancount:report excel` and the MCP tool `generate_report` are
  gone. The plugin makes no balance sheet for a chosen date and no income statement for a chosen
  period any more. Workbooks that you made before stay in the folder `reports/` of your book. To see
  your book, use [`/beancount:report`](reference/commands/report.md). For the figures of a date or a
  period, ask Claude in the chat.
- The German starter chart and the Testbuch have no account `Expenses:Steuern:SVS` for the social
  insurance of self-employed persons any more. A book that you have keeps this account and its
  transactions. See [`starter_chart`](reference/mcp-tools.md#starter_chart).

### Fixed

- The docs now say what goes to Anthropic: what Claude reads to help you, as in every chat with
  Claude. Before, they said only that the plugin sends no data to a server.
- After the onboarding, Claude and the docs now say how your entries get a category: Claude takes the import back and
  does it again with categories, if you want. Before, they said that you can set categories in the app, but the app
  can't do this.
- The docs no longer use Dispatch for the way from your phone, because Anthropic has retired it. There is no tested way
  from the phone at the moment.
- A new book no longer replaces a file `rules.beancount` that is already in the folder. The plugin names the file and
  creates no book, as for the other files of a book.

## 0.5.3 - 2026-12-30

### Changed

- Changes inside the plugin. Nothing that you see is different.

## 0.5.2 - 2026-12-28

### Fixed

- The links to the documentation and to the repository work again. They go to
  <https://stackread.github.io/beancount-plugin/> and to
  <https://github.com/stackread/beancount-plugin>.

## 0.5.1 - 2026-12-28

### Changed

- The installed plugin is smaller: it has about 1.9 MB on your computer, before about 9.0 MB.
  The page "Haushaltsbuch" has 0.9 MB of it, before 5.2 MB. The pages look and work as before.

### Fixed

- The link next to a chart of the page "Haushaltsbuch" shows its arrow icon again, for example
  on the page "Kennzahlen".
- The note "Aus den Buchungen erkannt" of the page "Daueraufträge" shows its icon again.
- [`propose_transactions`](reference/mcp-tools.md#propose_transactions) accepts for `account`
  and `counter_account` only a whole account name, for example `Expenses:Food`. It refuses a
  name with a space or a line break. The book does not change. `commit_proposal` checks the
  account names of the proposal again before it writes.
- [`open_ui`](reference/mcp-tools.md#open_ui) gives the browser a start file that only your user
  account can read, not the address of the page. Other users of the computer cannot see the
  address in the list of processes.

## 0.5.0 - 2026-12-28

### Added

- A Testbuch: a made-up household in Austria with two adults, one child and a rented flat. Type
  `/beancount:onboarding` and select „Testbuch ansehen“. The Testbuch goes into the folder
  `~/.beancount/testbuch`. See [Try the plugin with a Testbuch](guides/try-the-plugin-with-a-testbuch.md).
- The page "Haushaltsbuch" shows a question-mark icon after each special term of a table, for
  example after "Unterschied" and "Kontostand danach". Put the pointer on the icon. To use the
  keyboard, go to the icon or to its column title with the Tab key. A tooltip shows the definition
  of the term.
- Each row of cards of the page "Kennzahlen" with a special term has the link "Begriffe anzeigen".
  The link opens a list with the definition of each term of the row.

### Changed

- The balance chart of the tab "Forecast" of the page "Jahresbericht" writes the months of its
  time axis as "Jän.", "Feb.", "März". When the chart covers two years, the year stands under the
  first month of each year.
- The page "Jahresbericht" counts a month as complete when the book has entries up to its last
  day. With entries up to 31 December, the year has no running month.
- The cause next to the label of a low balance names the larger sum before the lowest day. When
  the variable expenses of the budget take more money than the upcoming payments, the cause names
  the variable expenses. Otherwise it names the largest payment.
- The page "Haushaltsbuch" shows the command in code format in the state "Noch kein Buch", in
  each error state, in the banner of a lost connection and on the page "Diese Adresse gilt nicht
  mehr", for example `/beancount:report`. The words stay the same.
- A long payee, narration or description in a table wraps inside its column. The column grows to
  at most twice its normal width. After 4 lines, the text is cut.
- On a narrow screen, each table stays a table and scrolls to the side. It no longer shows its
  rows as cards. This applies also to the table in the details of a difference to the budget
  on the page "Bericht".
- For developers: the workflow of the repository is now a read-only copy of the package
  `stackread/agent-dev-workflow` 1.1.0, with 8 skills. Only `.claude/workflow/config.md` holds
  the facts of this repository. `tools/check.sh` checks the copy.
- For developers: the workflow `.github/workflows/release.yml` creates the tag and the GitHub
  release of a version after the merge of the release PR.
- For developers: only the release builds and commits the shipped page
  `plugin/mcp/beancount_mcp/webui/`. A spec branch no longer commits it.
- [`run_query`](reference/mcp-tools.md#run_query) runs only one statement that reads the book:
  `SELECT`, `BALANCES`, `JOURNAL` or `PRINT`. It refuses a command of the `bean-query` shell
  (for example `.output`), a statement that does not read the book, a text that starts with `-`
  and a second statement after `;`.
- [`create_book`](reference/mcp-tools.md#create_book) refuses a name with a quotation mark (`"`),
  a backslash (`\`), a line break, a tab or another control character. It then creates no
  directory and no file.
- The page "Haushaltsbuch" sends security headers. No other website can show the page in a
  frame. The browser loads scripts only from the local address of the page.
- [`revert`](reference/mcp-tools.md#revert) keeps each change in the book folder that is not in a
  commit when the plugin cancels the revert. Before, a cancelled revert removed these changes.
  The page "Haushaltsbuch" uses `revert` only to undo the approval of a plan and to undo that
  undo. It refuses every other commit and does not change the book.
- While Claude runs a task of the page "Haushaltsbuch", the tools that change the book refuse,
  for example `add_transactions`, `approve_plan` and `revert`. The book does not change. The
  message names the task and how to end it. `set_debt_data` writes only values whose preview
  was on the page before the task started. The task stops the writes until Claude ends it with
  `complete_claude_task`, until you delete its draft, or until 30 minutes pass after its start
  ([`start_claude_task`](reference/mcp-tools.md#start_claude_task)).
- [`stage_receipt`](reference/mcp-tools.md#stage_receipt) accepts only a full path, for example
  `~/Downloads/receipt.jpg`. It refuses a relative path, and a hidden file or a file in a hidden
  folder of your home folder, for example `~/.ssh/`.
- [`propose_receipt_transaction`](reference/mcp-tools.md#propose_receipt_transaction) changes a
  line break or another control character in the description of a line item to a space. Each
  line item stays one comment line of the entry.
- The write tools, for example [`add_directives`](reference/mcp-tools.md#add_directives), refuse
  an indented `option`, `plugin` or `include` line. The book does not change.
- The tooltip of the statuses "Notiz fehlt", "Offen" and "Fehler" starts with the status, for
  example "Notiz fehlt. Schreib die Notiz im Chat."
- The icon of an account type in the tree of the page "Kontenplan" shows no tooltip of the
  browser. A screen reader reads the type as before.

### Removed

- The target group „Kleinunternehmen“: its Testbuch and its starter chart of accounts. The plugin
  serves only private households. `/beancount:onboarding` asks no target group any more. For
  other accounts, open your own accounts with `/beancount:onboarding` or in the chat.
- The parameter `target_group` of the MCP tools
  [`create_demo_book`](reference/mcp-tools.md#create_demo_book) and
  [`starter_chart`](reference/mcp-tools.md#starter_chart). Call `create_demo_book(path)` and
  `starter_chart(language, currency)` instead.
- The guide "Examine the book in Fava". To see the book in the browser, type
  [`/beancount:report`](reference/commands/report.md).

### Fixed

- The month charts of the page "Jahresbericht" (tabs "Ausgaben" and "Einnahmen") and of the page
  "Kennzahlen" show a month with a negative sum under the zero line. Before, the line was cut. A
  sum is negative when money comes back, for example on a credit card account.
- The Excel workbook of `/beancount:report excel` writes the text of the book as text. A payee or
  a narration that starts with `=`, `+`, `-` or `@` shows as the same text in Excel. Excel never
  calculates it as a formula.
- `propose_transactions` and `stage_receipt` read only a regular file. A path to a named pipe, a
  device or a socket gets a clear message at once. Before, the tool could wait without an end.
  Each tool reads at most its limit, also when the file grows during the read.
- Only your user account can read the files of the plugin. On macOS and Linux, the plugin
  creates each folder with the mode `0700` and each file with the mode `0600`: the book with its
  history, `~/.beancount/config.json`, receipts, Excel workbooks and the working state
  (`.plugin/`). When the plugin starts, it also sets these modes for the files of earlier
  versions in `~/.beancount` and in the folder of the book.
- [`open_ui`](reference/mcp-tools.md#open_ui) gives the address of the page to the browser in a
  way that other users of the computer cannot read. When the browser opened the page, the result
  of the tool has no address.
- [`propose_transactions`](reference/mcp-tools.md#propose_transactions) refuses a currency that
  is not a currency code, for example `EUR`. This applies to each currency of the file, to the
  column that `columns` names and to the parameter `currency`. The book does not change.
- An import keeps a backslash (`\`) in the text of a row as text. Before, a backslash at the
  end of a text stopped the import, or changed the next text of the row.
- The import of a Bank Austria export reads only the first sheet of the file. A file with many
  sheets does not use much memory.
- The import of a Bank Austria export refuses an amount that is not a number, is infinite or is
  too large, with the number of the row. Before, the import stopped with an error that did not
  name the cause.

## 0.4.0 - 2026-12-19

### Added

- The page of one difference of the page "Jahresbericht" ("Verlauf ansehen") has a search
  field above the table of the other months, for example `notiz:werkstatt` or `unterschied>100`.
  The page keeps the search in its address.
- Read the documentation as a website: <https://b0r1sp.github.io/beancount-plugin/>.
- [Learn](learn.md): the concepts of the plugin in learning order, from double-entry bookkeeping
  to the git history of the book.
- The [Guides](README.md#guides): one page for each task, for example
  [Import a bank statement](guides/import-a-bank-statement.md) and
  [Undo a change](guides/undo-a-change.md).
- The [Reference](README.md#reference): one page for each command.
- Two sections "Advanced" in the [index](README.md): "Advanced (needs a terminal)" has the
  guide "Examine the book in Fava". "Advanced: how the plugin works" has one entry for each
  [MCP tool](reference/mcp-tools.md) and each [environment variable](reference/environment.md).
- The guide [Use the plugin from your phone](guides/use-the-plugin-from-your-phone.md): give a
  task to the Claude desktop app from the Claude app on your phone (not tested).
- A starter chart of accounts for a small business: an Einnahmen-Ausgaben-Rechnung with the
  Kleinunternehmerregelung. See the parameter `target_group` of
  [`starter_chart`](reference/mcp-tools.md#starter_chart).
- A Testbuch for a small business: a book with example data in its own directory, with dates up
  to the last full month. See [`create_demo_book`](reference/mcp-tools.md#create_demo_book).
- The guide [Try the plugin with a Testbuch](guides/try-the-plugin-with-a-testbuch.md): try
  the commands on example data, then go back to your own book.
- The page "Haushaltsbuch": [`/beancount:report`](reference/commands/report.md) opens your book
  in the browser, with the report "Jahresbericht", the accounts with their balances "Kontenplan",
  the list of all entries "Journal", the events "Ereignisse" and the list "Regeln". The page stays
  current while the Claude desktop app runs. See
  [The page in the browser](guides/see-where-your-money-goes.md).
- The page "Übersicht" in the section "Budget" of the page "Haushaltsbuch": the categories of a
  period of whole months by group, each with its budget, the spent amount and the remaining
  amount. Select the period next to the title, for example "Letzter Monat"; the default is the
  running year. A category over its budget has the mark "Über Budget". The page "Haushaltsbuch"
  opens with this page. See [The page in the browser](guides/see-where-your-money-goes.md).
- A search and filters on the page "Übersicht": search the categories with the search syntax of
  the list "Journal", for example `gruppe:variabel`. The filters "Über Budget" and "Ohne Budget"
  and the menu "Gruppe" write their condition into the search. A reload keeps the search and the
  collapsed groups. See [The page in the browser](guides/see-where-your-money-goes.md).
- A line chart on the page "Übersicht": the booked amount of each month, with one line for each
  group. With a search or a filter, the chart shows the categories of the result, at most the 5
  largest. A period of 1 month has no chart. See
  [The page in the browser](guides/see-where-your-money-goes.md).
- The page "Übersicht" without a budget: a period without months with a budget shows only the
  booked amounts, without the columns "Budget", "Übrig" and "Status". If only some months of the
  period have a budget, a line under the tables names these months, and the status counts only
  them. See [The page in the browser](guides/see-where-your-money-goes.md).
- A note on the page "Übersicht" when your last booking is older than today: it tells how many
  days ago it was. See [The page in the browser](guides/see-where-your-money-goes.md).
- A period and a line chart on the page "Kontenplan". See
  [The page in the browser](guides/see-where-your-money-goes.md).
- The page "Forecast" in the section "Budget". It shows each category with the booked amount up
  to your last booking. It adds the amounts of your active plan up to the end of the plan. The
  chart shows this part as dashed lines. Without an active plan, the page leads you to "Plan
  erstellen". See [The page in the browser](guides/see-where-your-money-goes.md).
- The page "Kennzahlen" in the section "Berichte": a line chart of your income and your expenses
  for each complete month of a period, and cards with the key figures of the period: "Einnahmen",
  "Ausgaben", "Überschuss" and "Ausgaben pro Monat". Select the title of a card with an arrow to
  open the "Jahresbericht". Select the period next to the title; the default is the running year.
  See [See the key figures of your book](guides/see-the-key-figures-of-your-book.md).
- The cards of the running month on the page "Kennzahlen": "Ausgaben im <Monat>" with the change to
  the same days of the last month, "Unterschied zum Budget" of your active plan, "Ausgaben pro
  Monat" of the last 3 complete months and "Nettovermögen". See
  [The cards of the running month](guides/see-the-key-figures-of-your-book.md#the-cards-of-the-running-month).
- The cards of the outlook on the page "Kennzahlen": "Schuldenfrei in", "Ziel des aktiven Plans"
  with a progress bar, "Erwarteter Überschuss bis Jahresende" and "Tiefster Kontostand". See
  [The cards of the outlook](guides/see-the-key-figures-of-your-book.md#the-cards-of-the-outlook).
- A note on the page "Übersicht" for a period without a budget: it tells you when your plan
  starts, or that no plan is active. See
  [The page in the browser](guides/see-where-your-money-goes.md).
- Write a goal for a plan in the page "Haushaltsbuch": "Neuer Plan" has a field for the goal
  and example goals. On a draft, answer a question of Claude with a button or in your own
  words. "Chat öffnen" opens the Claude desktop app with the message that starts Claude. See
  [Write the goal in the app](guides/create-a-plan-to-pay-off-debts.md#write-the-goal-in-the-app).
- Approve a draft of a plan in the page "Haushaltsbuch" with **Plan freigeben**. The page
  "Aktiver Plan" shows the approved plan with its chart and tables, and takes the approval back
  with **Freigabe rückgängig machen**. **Entwurf löschen** deletes a draft after a question. See
  [Approve the plan in the app](guides/create-a-plan-to-pay-off-debts.md#approve-the-plan-in-the-app).
- The page "Haushaltsbuch" shows each draft of a plan with its chat: your messages, the
  questions and the answers of Claude, and the state of the draft. The menu has one link for
  each draft in the section "Plan". See
  [The page in the browser](guides/see-where-your-money-goes.md).
- The book keeps the interest rate and the minimum payment of a debt. Claude reads them with
  [`list_debts`](reference/mcp-tools.md#list_debts) and writes them, after a preview, with
  [`set_debt_data`](reference/mcp-tools.md#set_debt_data).
- Drafts of a plan: Claude can store a proposal for a plan as a draft, list the drafts and
  delete one. A draft does not change the book. See
  [`save_plan_proposal`](reference/mcp-tools.md#save_plan_proposal).
- A plan to pay off your debts by a month: Claude calculates the payment, the interest and
  the balance of each debt for each month with a tested tool. If the month is not reachable,
  the tool gives the earliest month and the plan for it. See
  [`plan_debt_payoff`](reference/mcp-tools.md#plan_debt_payoff).
- The command [`/beancount:inbox`](reference/commands/inbox.md): Claude runs the messages that
  you wrote for it on a draft of a plan, and stores a question or a proposal on the draft.
- Approval of a plan: Claude can approve a draft after a preview. The plan is then the budget of
  the book from the next month. You can undo the approval. See
  [`approve_plan`](reference/mcp-tools.md#approve_plan) and
  [`active_plan`](reference/mcp-tools.md#active_plan).
- A guided plan to pay off debts: tell Claude a goal such as "Ich will in 2 Jahren schuldenfrei
  sein". Claude asks you which debts, by which month and where extra money can come from, and
  stores a proposal as a draft. See
  [Create a plan to pay off debts](guides/create-a-plan-to-pay-off-debts.md).
- The page "Haushaltsbuch" shows the proposal of a draft below its chat: the month of the goal,
  a chart of each debt for each month of the plan, and 3 tabs with your numbers of today next to
  the proposal. If the goal is not reachable, a message names the month that you wanted and the
  earliest month. See [The page in the browser](guides/see-where-your-money-goes.md).
- A search and filters on the tabs "Ausgaben" and "Einnahmen" of the page "Jahresbericht":
  search the categories with the search syntax of the list "Journal", for example
  `unterschied>0`, or select the filter "Status › Über Budget". The row "Summe" and the group
  rows add only the categories of the result. "Spalten auswählen" hides a year column. See
  [The page in the browser](guides/see-where-your-money-goes.md).
- The page "Einstellungen > Allgemein" of the page "Haushaltsbuch": the name, the folder and the
  currency of the book, the number of accounts and transactions, the first and the last
  transaction, the last change, and your name. The header of the page shows the name of the book
  and your name. Tell Claude your name in the chat, for example "Nenn mich Alex"
  ([`set_user_name`](reference/mcp-tools.md#set_user_name)).
- The page "Einstellungen > Daueraufträge" of the page "Haushaltsbuch": each payment that comes
  back, with its next date, its status ("Überfällig", "Fällig", "Geplant", "Bezahlt",
  "Beendet"), its amount and how often it comes. When the book has no schedule, the page shows
  the monthly payments that the plugin found in the transactions
  ([`list_schedules`](reference/mcp-tools.md#list_schedules)).
- Claude can read a folder of downloaded bank files and tell what is in it: the bank exports with
  their account and period, the PDF files, the images and the other files. The folder does not
  change ([`scan_folder`](reference/mcp-tools.md#scan_folder)).
- Claude can sort the files of a folder after your yes: bank exports go to
  `Umsatzlisten/<account>/<year>/`, PDF files and images to `Belege/`. No file gets a new name,
  and no file is overwritten or deleted. You can undo the sort
  ([`propose_sort`](reference/mcp-tools.md#propose_sort),
  [`sort_files`](reference/mcp-tools.md#sort_files),
  [`undo_sort`](reference/mcp-tools.md#undo_sort)).

### Changed

- The command `/beancount:init` is now
  [`/beancount:onboarding`](reference/commands/onboarding.md). Type the new name. The old name
  does not work any more.
- [`/beancount:onboarding`](reference/commands/onboarding.md) first asks how you start:
  „Eigene Umsatzlisten übernehmen“ or „Testbuch ansehen“. Then it asks for the target group,
  „Kleinunternehmen“ or „Private“. With „Testbuch ansehen“, Claude creates the Testbuch at once.
  Your own book gets the name and the starter chart of your target group, in euro. The command
  has no arguments any more. At the end, Claude offers to open the app "Haushaltsbuch" in the
  browser. The guide [Try the plugin with a Testbuch](guides/try-the-plugin-with-a-testbuch.md)
  starts with `/beancount:onboarding`.
- With „Eigene Umsatzlisten übernehmen“,
  [`/beancount:onboarding`](reference/commands/onboarding.md) asks for the folder of your bank
  files and creates the book in that folder. Claude reads the folder, proposes a name for each
  account and shows the sort of the files. After your yes, Claude sorts the files, offers the
  starter chart and takes over the transactions of each account after one preview. The
  transactions come in without a category. To undo the sort, write „Mach das Sortieren
  rückgängig“ or use [`/beancount:undo`](reference/commands/undo.md).
- The page "Jahresbericht" keeps the search of the tabs "Ausgaben", "Einnahmen", "Unterschiede"
  and "Forecast" in its address. A reload or a link shows the same search. The search stays when
  you select another year and drops when you select another tab. See
  [The page in the browser](guides/see-where-your-money-goes.md).
- Claude answers in the same way in each command and in a chat about the book: friendly, patient
  and short, in plain words. Claude answers in the language of your message. Claude says
  "Buchung", not "transaction", and "Umsatzliste", not "CSV". The plan to pay off debts uses
  these rules too.
- The charts over time of the page "Haushaltsbuch" draw no gray band at the pointer any more.
  Put the pointer on a date: a box shows the date and the value of each line at that date, in the
  order of the legend. An expected value shows only from its first expected date. A budget is a
  dashed line in steps, on top of the other lines.
- The month charts of the tabs "Ausgaben" and "Einnahmen" of the page "Jahresbericht" are lines,
  not bars. The running month is a dashed segment "Erwartet bis Monatsende".
- The page "Haushaltsbuch" shows its headings in fewer, clearly different sizes. The title of a
  message such as "Noch keine Einnahmen" or "Keine Buchungen gefunden" is now as large as the
  title of a chart, not larger.
- The tab "Prognose" of the page "Jahresbericht" is now "Forecast", as the new page.
- The page "Jahresbericht" shows a low balance in the forecast as a small yellow label, not as a
  large yellow box. The cause and the link "Kommende Zahlungen ansehen" are next to it. The cause
  gives the date as "15. März 2027" and the amount in whole euros.
- The syntax reference of each list opens from the button "Suchsyntax anzeigen" under the search
  field. You can change its width. Close it with the button at the upper right or with Escape.
- To see the book in the browser, the plugin recommends the app "Haushaltsbuch"
  ([`/beancount:report`](reference/commands/report.md)) in place of Fava. The guide
  "Examine the book in Fava" stays.
- You do not install the git program any more. The plugin keeps the history of the book itself, in the same
  hidden `.git` folder. Books that you made before keep their history and their undo. See
  [The book](learn.md#the-book).
- The [quick start](quick-start/claude-desktop.md) needs no terminal: Claude installs uv
  from the **Code** tab. The commands to install it yourself are in a closed block.
- The [guides](README.md#guides) use plain words. They tell how to copy the path of a file. Claude
  proposes the account of a statement. The word for the place of the book is "folder".
- [Learn](learn.md) and the command pages use plain words. Learn tells how to make a backup of
  the book and how to show hidden folders.
- The documentation for end users moved to `docs/`. The [index](README.md) links to each page.
- The [README of the repository](https://github.com/b0r1sp/beancount-plugin#readme) is a landing
  page with a section for users and a section for developers.
- The [quick start](quick-start/claude-desktop.md) covers only the Claude desktop app: Cowork, the
  new Claude experience and the **Code** tab. The install for Claude Code in a terminal moved to
  the developer docs:
  [Install for development](https://github.com/b0r1sp/beancount-plugin/blob/main/dev/README.md#install-for-development).

### Removed

- The HTML report. `/beancount:report` opens the page in the browser instead. The balance sheet
  and the income statement are in the Excel workbook: type `/beancount:report excel`. See
  `generate_report`.

## 0.3.0 - 2026-12-06

### Added

- Categorisation rules. A rule puts the rows of a counterparty on one account. The rules are in
  the file `rules.beancount`. See [Categorisation rules](reference/mcp-tools.md#add_rule).
- The MCP tools `add_rule`, `list_rules` and `remove_rule`. `commit_proposal` with
  `remember=true` keeps the accounts that you selected as rules.
- Account proposals from the history of the book. See
  [Proposed accounts](reference/mcp-tools.md#propose_transactions).
- The summary of an import shows the source of each account. See
  [Proposed accounts](reference/mcp-tools.md#propose_transactions).
- Starter charts of accounts in German (Austria) and English. `/beancount:init` offers
  them. See the MCP tool `starter_chart` in the [MCP tools](reference/mcp-tools.md#starter_chart).
- The skill `beancount-accounting` has conventions for a household book, for example loans,
  children and sinking funds.

### Changed

- `propose_transactions` reads a statement from its `file_path` in place. It does not copy the
  file into the book. See [Statement import](reference/mcp-tools.md#propose_transactions).
- Bank Austria: the payee of a payment through SumUp, PayPal or Klarna keeps the name of the
  merchant. Example: "SUMUP VETTORE" instead of "SUMUP".

### Fixed

- Bank Austria: the import finds the IBAN of the counterparty also in the "Belegdaten" and in the
  booking text, if the account columns are empty.
- An import into a book with its own included files no longer opens its accounts a second time.

## 0.2.0 - 2026-12-02

### Added

- Import of the Bank Austria "Umsatzliste" (`.xls`). See
  [Bank Austria export](reference/mcp-tools.md#propose_transactions).
- `propose_transactions` reads a statement from a local file. Give the full path in `file_path`.
  The size of the file is not a problem for the model.
- The command `/beancount:location` and the MCP tool `set_book_location`. They set the directory
  of the book. See [Use a different folder for the book](guides/use-a-different-directory.md).

### Changed

- The import identifies a payee by the IBAN of the counterparty, not by the name. See
  [Statement import](reference/mcp-tools.md#propose_transactions).
- The import recognises column headers with umlauts in other spellings, for example `Waehrung`
  and `Empfaenger`.
