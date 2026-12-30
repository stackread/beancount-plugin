---
description: Open the report of the book in the browser.
---

Open the report of the user's Beancount book in the browser. Each argument opens the page too, for
example `html`. Arguments: `$ARGUMENTS`

1. Call `book_status`. If there is no book, tell the user to run `/beancount:onboarding`. If the
   book is empty, tell the user to import data with `/beancount:ingest`. In both cases, stop.

2. Call `open_ui`. Answer in German with these exact sentences. `<Name>` is the name of the book
   from `book_status`. `<URL>` is `url` from the result.
   - The first argument is `excel` or `xlsx`, in upper or lower case: start the answer with "Den
     Bericht als Excel-Datei gibt es nicht mehr." Then continue with the sentences for `opened`.
   - `opened` is true: "Die Seite ist im Browser offen. Sie zeigt das Buch <Name> und bleibt
     aktuell, solange die Claude-App läuft." Do not give the URL.
   - `opened` is false: "Der Browser hat sich nicht geöffnet. Öffne diese Adresse: <URL>" Then:
     "Die Seite zeigt das Buch <Name> und bleibt aktuell, solange die Claude-App läuft."

3. The page has no balance sheet and no income statement. When the user asks for one of them, give
   the figures in the chat. Read them with `run_query` or `balances`:
   - Balance sheet of a date: use this query. `<currency>` is the currency of the book, `<date>` is
     the date and `<day after>` is the next day. `Equity:Earnings:Current` is the result of all
     income and expenses up to the date.
     `SELECT account, sum(convert(position, '<currency>', <date>)) AS amount FROM CLOSE ON <day after> CLEAR WHERE account ~ '^(Assets|Liabilities|Equity)' GROUP BY account ORDER BY account`
   - Income statement of a period: use this query. An income is negative in the result.
     `SELECT account, sum(convert(position, '<currency>', date)) AS amount WHERE account ~ '^(Income|Expenses)' AND date >= <first day> AND date <= <last day> GROUP BY account ORDER BY account`
   - For the total of each part, write `root(account, 1) AS part` in place of `account`. Use
     `GROUP BY part` and no `ORDER BY`.
   - The balance sheet uses the rate of its date, the income statement the rate of each entry. Tell
     the user this only when the two results differ because of it.
   - `balances` gives the balances without a date and does not convert.
   - When an amount has no price in the currency of the book, name it with its currency. Say that
     it is in no total.

The plugin makes no Excel file and no HTML file. Do not delete a file in the folder `reports/` of
the book: it can hold workbooks of earlier versions.

Take each number from the tools. Do not calculate a number yourself.

Write each answer to the user with the rules of the skill `beancount-voice`.
