# See where your money goes

Where does your money go each month? The app „Haushaltsbuch“ (household book) shows it in your browser: your spending by
month and category, each account, each entry, and the payments that come back every month.

## What you need

- A book with entries, for example from [a bank statement](import-a-bank-statement.md).
- The Claude desktop app, open on the same computer. The app works only while it runs.
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough.

## Steps

1. Open the app. Type this in the chat:

   ```text
   /beancount:report
   ```

   Your browser opens with „Übersicht“ (overview), the first page of the app. All pages are in the menu on the left.
2. Look at „Übersicht“. The chart shows each month, with one line for each group of categories. Below the chart, two
   tabs show the numbers:

   | Tab | What you see |
   | --- | --- |
   | „Monate“ (months) | One row for each category and one column for each month. The last column, „Summe“ (sum), has the whole period. A month without an amount is empty. In a narrow window, scroll the table to the side: the names of the categories stay. |
   | „Zeitraum“ (period) | Each category with one sum for the whole period: „Eingenommen“ (received) for your income and „Ausgegeben“ (spent) for your expenses. |

   The app opens with „Monate“. The search field is above the table, below the two tabs. It works for both tabs and
   for the chart.

   [![The page „Übersicht“: the menu on the left, the button with the period under the title, the note „Kein Plan aktiv“ with the link „Plan erstellen“, a chart with one line for each group of categories, and below it the two tabs „Monate“ and „Zeitraum“, the search field and the first rows of the table of the months](../images/app-overview.png)](../images/app-overview.png)

   The note „Kein Plan aktiv“ (no active plan) says that you have no budget yet. That's normal for a new book and for a
   Testbuch. [What a plan adds](#what-a-plan-adds) shows what changes with a budget.

3. Choose the months. Select the button with the period, for example „Jänner–November 2026“ (January to November).
   „Dieser Monat“ (this month) is the month of your last entry. „Letzter Monat“ (last month) is the month before it.

   Both tabs now show only the month that you chose. There's no chart for a single month.
4. See the whole year. In the menu, select „Jahresbericht“ (yearly report). The chart shows what you spent in each
   month.

   [![The page „Jahresbericht 2026“: the note „Noch kein Budget“ with the link „Plan erstellen“, and a chart with one line for the spending of each month of the year](../images/app-yearly-report.png)](../images/app-yearly-report.png)

   Below it, a table has one row for each category and one column for each month. The tabs show more:

   | Tab | What you see |
   | --- | --- |
   | „Ausgaben“ (spending) | What you spent in each category |
   | „Einnahmen“ (income) | What came in |
   | „Unterschiede“ (differences) | Months in which a category was far from its budget. Without a budget, the tab says „Noch kein Budget“ (no budget yet), with the link „Plan erstellen“ (create a plan). |
   | „Forecast“ | The balance that you can expect in your current account in the next 3, 6 or 12 months |

   Without a budget, the expected balance counts only the [payments that come back](#see-the-payments-that-come-back).
   Your other expenses, for example groceries, aren't in it. So the real balance will be lower. The tab tells you this
   in one line above its list, „Kommende Zahlungen“ (upcoming payments).

5. Find the entries behind a number. Select „Ist“ (what really happened: the entries of your accounts and categories).
   The chart at the top shows the balance of your accounts at the end of each month. The entries are below it. The
   button with the period at the top chooses the months for both. At first, it's „Dieses Jahr“ (this year).

   To see one account or one category, select the button „Konto“ (account) above the entries, then a row of its list.
   In a long list, type a part of the name into the search field of the list. You can select more than one row. The
   chart and the entries now show only what you selected. For an account, the chart shows its balance at the end of
   each month, and the line above the entries shows its balance on the day of your last entry. For a category, you see
   what it cost in each month, and its sum for the period. „Alle Konten anzeigen“ (show all accounts) takes the filter
   away.

   [![The page „Ist“ with the account „Giro“ in the filter „Konto“: the button with the period, a chart of the balance of „Giro“ at the end of each month, and the entries of „Giro“ below the chart](../images/app-accounts.png)](../images/app-accounts.png)

6. Look for one payment. Select „Journal“ (all entries, the newest first) and type a word into the search field, for
   example `bäckerei`. Select an entry to see its details: the date, the category and the accounts.

<details>
<summary>More ways to search and filter</summary>

- Click into the search field above a table. A list shows what you can search for, for example `status` or `betrag`
  (the amount). Select an entry, or type a part of its name and press Enter.
- The last entry of this list, „Suchsyntax anzeigen“ (show the search syntax), opens all the rules of the search.
- In „Journal“, select the button „Datum“ (date) next to the search field, then „Letzter Monat“ (last month). You see
  only the entries of that month. For a holiday, fill in „Erster Tag“ (first day) and „Letzter Tag“ (last day).
  „Zeitraum zurücksetzen“ (reset the period) brings all entries back.
- On „Übersicht“, `gruppe:variabel` shows only the group „Variabel“ (variable costs). The chart and both tabs then
  show only these categories.
- In „Journal“, the filter „Status“ with „Offen“ (open) shows the entries that Claude still wants to check with you.

</details>

### See the payments that come back

1. In the menu, select „Daueraufträge“ (recurring payments), under „Einstellungen“ (settings).
2. Read the list. It shows each payment with its next date, its amount and its status:

   | Status | What it means |
   | --- | --- |
   | „Bezahlt“ (paid) | The payment is in your book. |
   | „Fällig“ (due) | It comes within 7 days after your last entry. |
   | „Geplant“ (planned) | It comes later. |
   | „Überfällig“ (overdue) | Its date is before your last entry, and it isn't in your book. |
   | „Beendet“ (ended) | A single payment that is over. Payments that the plugin found itself never have this status. |

The plugin finds these payments itself, so you don't enter them. It looks for a payment in your current account that
came once in each of the last 4 full months, to the same payee, with nearly the same amount. A yearly insurance isn't
in the list.

### What a plan adds

The app has a budget only when you approved a plan. It never makes one up from your past spending. To get a budget,
[make a plan](create-a-plan-to-pay-off-debts.md) and approve it. From the first month of the plan, you see more:

| Where | What a plan adds |
| --- | --- |
| „Übersicht“, under the title | A block that names the plan behind your budget: „Dein Budget kommt aus deinem aktiven Plan“ (your budget comes from your active plan). It shows the name of the plan, the day you approved it and its first month. „Aktiven Plan ansehen“ (see the active plan) opens the plan. |
| „Übersicht“, the tab „Monate“ | Above the table, the buttons „Gebucht“ (booked), „Budget“ and „Unterschied zum Budget“ (difference to the budget). They change what the months show. A difference with „+“ is over the budget, one with „−“ is under it. |
| „Übersicht“, the tab „Zeitraum“ | The columns „Budget“ and „Übrig“ (left) next to „Ausgegeben“, and a status for each category of your expenses, for example „Im Budget“ (within the budget) or „Über Budget“ (over the budget). |
| „Übersicht“, next to the search field | The filter „Über Budget“. It shows only the categories that cost more than planned. |
| „Jahresbericht“, the chart | A dashed line for the budget, next to the line of your spending. |
| „Jahresbericht“, the tabs „Ausgaben“ and „Einnahmen“ | Above the table, the buttons „Budget“ and „Unterschied“ (difference) next to „Ausgegeben“ or „Eingenommen“. They change what the months show. At the right end of the table, the columns „Budget“, „Erwartet bis Jahresende“ (expected by the end of the year) and „Unterschied zum Budget“ (difference to the budget). |
| „Jahresbericht“, the tab „Unterschiede“ | The months in which a category was far from its budget. |
| „Jahresbericht“, the tab „Forecast“ | An expected balance that also counts the budget of the categories without a payment that comes back. A second list, „Variable Ausgaben laut Budget“ (variable expenses by budget), shows this budget for each month. |

The note „Kein Plan aktiv“ on „Übersicht“ and the note „Noch kein Budget“ on „Jahresbericht“ are then gone.

The app shows the year of your last entry. So a plan that starts next year shows its budget when your book has an
entry from that year. Until then, „Übersicht“ says „Dein Plan gilt ab …“ (your plan starts in …) with the month.

### The other pages of the menu

| Page | What it shows | More about it |
| --- | --- | --- |
| „Kontenplan“ (the list of your accounts and categories) | Each account with its balance, the number of its „Buchungen“ (payments and income), and the dates of the first and the last one. Select an account to see its facts and its last 10 entries. From there, „Alle Einträge anzeigen“ (show all entries) opens „Ist“ for this account. | — |
| „Kennzahlen“ (key figures) | If you spend less than you earn | [See your key figures](see-the-key-figures-of-your-book.md) |
| „Forecast“, under „Budget“ | The next months of your plan. It needs an active plan, and it isn't the tab with the same name in „Jahresbericht“. | [Plan to pay off debts](create-a-plan-to-pay-off-debts.md#after-the-approval) |
| „Neuer Plan“ (new plan), „Aktiver Plan“ (active plan) | How you make a plan, and the plan that is your budget now | [Plan to pay off debts](create-a-plan-to-pay-off-debts.md) |
| „Ereignisse“ (events) | Dated facts that aren't payments, for example a move. Tell Claude in the chat to add one. | — |
| „Regeln“ (rules) | Which category the plugin suggests for which payee | [Let the plugin remember your categories](let-the-plugin-remember-your-categories.md) |
| „Allgemein“ (general) | The name, the folder and the size of your book, and its last change | [Choose the folder of your book](use-a-different-directory.md) |

### What the app can change

The app shows your book. It changes the book in only two cases: you approve a
[plan](create-a-plan-to-pay-off-debts.md), or you take the approval back. For everything else, use the chat. After a
change in the chat, the app shows the new numbers within a few seconds. Only your own computer can open the app.

## Example

You make a Testbuch in December 2026. Its last entry is from 30 November, so „Letzter Monat“ on „Übersicht“ is October.
The page has the note „Kein Plan aktiv“, because a Testbuch has no plan. You select „Letzter Monat“. On the tab
„Monate“, the category „Lebensmittel-Drogerie“ (groceries) has 892 € in the column „Okt.“ (October). You want to know
where they went. On „Ist“, you choose the same month and select „Lebensmittel-Drogerie“ in the filter „Konto“. Now
you see the 17 entries behind the 892 €: the supermarket, the farmers' market, the bakery.

## If something goes wrong

**The browser doesn't open**

Claude then gives you an address. Copy it into the browser on the same computer. It works once, for 10 minutes. If it
doesn't work any more, type `/beancount:report` again.

**The app says „Die Verbindung zum Buch ist unterbrochen“ (the connection to the book is lost)**

The Claude desktop app is closed, or it started the plugin again. The numbers that you see are the last ones. Open the
Claude desktop app and type `/beancount:report`.

**Last year is empty**

„Übersicht“, „Jahresbericht“ and „Kennzahlen“ show only the year of your last entry. „Letztes Jahr“ (last year) says
that there are no entries, even when your book has some. For earlier years, choose the period on „Ist“, search
in „Journal“, or ask Claude in the chat.

**A purchase with my credit card is missing**

„Übersicht“ and „Jahresbericht“ count the money that moves in and out of one account: the bank account with the most
entries. A card purchase isn't there. You see the payment of the card bill, in the group „Sparen und Kredit“ (savings
and credit). „Ist“ and „Journal“ show the purchases of all accounts.

**There's no budget**

The app shows a budget only for the months of a plan that you approved. Without a plan, „Übersicht“ says „Kein Plan
aktiv“ and shows only what you spent and earned. If your plan starts later or is over, the note names the month
instead: „Dein Plan gilt ab …“ (your plan starts in …) or „Dein Plan galt bis …“ (your plan ended in …). To get a
budget, [make a plan](create-a-plan-to-pay-off-debts.md) and approve it.

Did an older version show a budget that you never made? The app doesn't do this any more. A budget now comes only
from a plan that you approved.

**The numbers are old**

The app shows what is in your book. If your last entry isn't from today, „Übersicht“ tells you how many days ago it was.
[Import a new bank statement](import-a-bank-statement.md).

**The app tells me to add a „Dauerauftrag“ or a „Notiz“ (note) in the chat, but Claude can't do it**

That's right: the plugin has no way to do this today. The list of the recurring payments fills itself from your
entries.

## Related features

- [See your key figures](see-the-key-figures-of-your-book.md): find out if you spend less than you earn.
- [Undo a change](undo-a-change.md): take back your latest import when it put wrong entries into your book.
- [`/beancount:report`](../reference/commands/report.md): what the command does, and how to ask for the figures of one
  date.
