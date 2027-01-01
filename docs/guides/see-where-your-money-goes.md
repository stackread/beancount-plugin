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
2. Look at „Übersicht“. The chart shows each month, with one line for each group of categories. The tables below show
   each category: „Budget“, „Ausgegeben“ (spent) and „Übrig“ (left).

   [![The page „Übersicht“: the menu on the left, the button with the period under the title, and a chart with one line for each group of categories](../images/app-overview.png)](../images/app-overview.png)

3. Choose the months. Select the button with the period, for example „Jänner–November 2026“ (January to November).
   „Dieser Monat“ (this month) is the month of your last entry. „Letzter Monat“ (last month) is the month before it.

   The tables now show only the month that you chose. There's no chart for a single month.
4. See the whole year. In the menu, select „Jahresbericht“ (yearly report). The chart compares what you spent in each
   month with your budget.

   [![The page „Jahresbericht“: a line chart with the spending of each month of a year, next to the budget](../images/app-yearly-report.png)](../images/app-yearly-report.png)

   Below it, a table has one row for each category and one column for each month. The tabs show more:

   | Tab | What you see |
   | --- | --- |
   | „Ausgaben“ (spending) | What you spent in each category |
   | „Einnahmen“ (income) | What came in |
   | „Unterschiede“ (differences) | Months in which a category was far from its budget |
   | „Forecast“ | The balance that you can expect in your current account in the next 3, 6 or 12 months |

5. Find the entries behind a number. Select „Kontenplan“ (the list of your accounts and categories), then an account
   or a category. In a long list, type a part of the name into the search field above the list. The
   entries of the account are beside the list. If you scrolled down, scroll up again. In a narrow window, the
   entries are below the list. An account shows its balance on the day of your last entry. A category shows the sum of
   the period that you chose on this page. The chart above the list shows the balance of each account at the end of each
   month, or what each category cost in each month.

   [![The page „Kontenplan“ with the account „Giro“ selected: a chart of its balance at the top, the list of accounts on the left and the entries of „Giro“ on the right](../images/app-accounts.png)](../images/app-accounts.png)

6. Look for one payment. Select „Journal“ (all entries, the newest first) and type a word into the search field, for
   example `bäckerei`. Select an entry to see its details: the date, the category and the accounts.

<details>
<summary>More ways to search and filter</summary>

- Click into the search field above a table to see what you can search for, for example `status` or `betrag` (the
  amount). Select an entry, or type a part of its name and press Enter.
- Select „Suchsyntax anzeigen“ (show the search syntax) to see all the rules of the search.
- In „Journal“, select the button „Datum“ (date) next to the search field, then „Letzter Monat“ (last month). You see
  only the entries of that month. For a holiday, fill in „Erster Tag“ (first day) and „Letzter Tag“ (last day).
  „Zeitraum zurücksetzen“ (reset the period) brings all entries back.
- On „Übersicht“, `gruppe:variabel` shows only the group „Variabel“ (variable costs). The chart then shows only these
  categories.
- On „Übersicht“, „Über Budget“ (over the budget) shows only the categories that cost more than planned.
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

### The other pages of the menu

| Page | What it shows | More about it |
| --- | --- | --- |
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
The category „Lebensmittel-Drogerie“ (groceries) has 892 € spent, with a budget of 823 €. You want to know why. On
„Kontenplan“, you choose the same month and select „Lebensmittel-Drogerie“. Now you see the 17 entries behind the 892 €:
the supermarket, the farmers' market, the bakery.

## If something goes wrong

**The browser doesn't open**

Claude then gives you an address. Copy it into the browser on the same computer. It works once, for 10 minutes. If it
doesn't work any more, type `/beancount:report` again.

**The app says „Die Verbindung zum Buch ist unterbrochen“ (the connection to the book is lost)**

The Claude desktop app is closed, or it started the plugin again. The numbers that you see are the last ones. Open the
Claude desktop app and type `/beancount:report`.

**Last year is empty**

„Übersicht“, „Jahresbericht“ and „Kennzahlen“ show only the year of your last entry. „Letztes Jahr“ (last year) says
that there are no entries, even when your book has some. For earlier years, choose the period on „Kontenplan“, search
in „Journal“, or ask Claude in the chat.

**A purchase with my credit card is missing**

„Übersicht“ and „Jahresbericht“ count the money that moves in and out of one account: the bank account with the most
entries. A card purchase isn't there. You see the payment of the card bill, in the group „Sparen und Kredit“ (savings
and credit). „Kontenplan“ and „Journal“ show the purchases of all accounts.

**There's a budget, but I never made one**

Without a plan of your own, the app uses your monthly average of the year before as the budget. If your book has no
entries for that year, the app shows no budget. To set your own amounts, [make a plan](create-a-plan-to-pay-off-debts.md).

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
