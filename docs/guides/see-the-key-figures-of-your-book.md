# See your key figures

<a id="see-the-key-figures-of-your-book"></a>

Do you spend less than you earn? The page „Kennzahlen“ (key figures) of the app answers it in one look. It also shows
what you own minus what you owe, and how low your current account can fall in the next months.

<a id="before-you-start"></a>

## What you need

- A book with entries, for example from [a bank statement](import-a-bank-statement.md). The chart needs at least 2 full
  months.
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough.

## Steps

1. Open the app. Type this in the chat:

   ```text
   /beancount:report
   ```

2. In the menu on the left, select „Kennzahlen“, under „Berichte“ (reports). You see the year of your last entry.

   [![The page „Kennzahlen“: a chart with one line for the income and one line for the spending of each month, and below it the cards „Einnahmen“ and „Ausgaben“](../images/app-key-figures.png)](../images/app-key-figures.png)

3. Compare the two lines of the chart: „Einnahmen“ (income) and „Ausgaben“ (spending). Point to a month to see its
   amounts. „Jahresbericht ansehen“ (see the yearly report) above the chart opens the page with each category.
4. Read the cards below the chart. [What the cards mean](#what-the-cards-mean) explains each one.
5. To see other months, select the button with the period, for example „Jänner–November 2026“ (January to November).
   „Dieser Monat“ (this month) is the month of your last entry, and „Letzter Monat“ (last month) is the month before it.
   You can also choose the first and the last month yourself. There's no chart for a single month.
6. To see what is behind a number, select its card. A card with an arrow in its corner opens the page with the details.

<a id="result"></a>

### What the cards mean

The cards are in three rows. The first row follows the period that you choose. The second row is about the month of
your last entry. The app shows it only when your period has this month and at least one more. The third row,
„Ausblick“ (outlook), looks ahead from your last entry.

<a id="the-cards-of-the-period"></a>
<a id="the-cards-of-the-running-month"></a>
<a id="the-cards-of-the-outlook"></a>

| Row | Card | What it means |
| --- | --- | --- |
| Period | „Einnahmen“ (income) | Everything that came in. |
| Period | „Ausgaben“ (spending) | Everything that went out, also money that you moved to savings or paid for a loan or a card bill. „Fixkosten“ (fixed costs) is the part of it that goes to categories with a [recurring payment](see-where-your-money-goes.md#see-the-payments-that-come-back). |
| Period | „Überschuss“ (surplus) | Income minus spending. With a minus, more went out than came in. „Sparquote“ (savings rate) is the surplus in percent of your income. |
| Period | „Ausgaben pro Monat“ (spending per month) | The average of the full months of the period. |
| Month | „Ausgaben im …“ (spending in …) | Your spending of the month so far, compared with the same days of the month before. |
| Month | „Unterschied zum Budget“ (difference to the budget) | How far the month will be above (+) or below (−) the budget of your plan. |
| Month | „Ausgaben pro Monat“ (spending per month) | The average of the last 3 full months. |
| Month | „Nettovermögen“ (net worth) | The money in all your accounts minus all your debts. |
| „Ausblick“ | „Schuldenfrei in“ (free of debt in) | The months until your debts are paid, if you keep paying what you usually pay and add your usual surplus. |
| „Ausblick“ | „Ziel des aktiven Plans“ (goal of your active plan) | How much of your plan is done: for a debt plan the part of the debts that you paid, for another plan the part of its months that is over. |
| „Ausblick“ | „Erwarteter Überschuss bis Jahresende“ (expected surplus until the end of the year) | Income minus spending of the whole year: what is in your book, plus your plan for the rest. |
| „Ausblick“ | „Tiefster Kontostand“ (lowest balance) | The lowest balance to expect in your current account in the next 6 months. |

Income and spending count for one account: the bank account with the most entries. Money that you move from it to
savings counts as spending, so a surplus near 0 can be good news. „Nettovermögen“ counts all accounts.

<details>
<summary>How the app calculates it in detail</summary>

- **Full months.** The month of your last entry isn't complete. So the chart, the averages and the gray area behind a
  number leave it out. The sums count it, and the card tells you up to which day: „Gebucht bis …“ (booked until …).
- **„Unterschied zum Budget“.** Each category counts with its budget, or with its spending when that is already
  higher. The card also says „Im Budget“ (within the budget) or „Über Budget“ (over the budget).
- **„Schuldenfrei in“.** The app starts with the balance, the interest rate and the minimum payment of each debt. The
  amount for each month is what you usually pay for your debts plus your usual surplus, on average over the last 3 full
  months, and at least all minimum payments. The card shows this amount. Each month, the app adds the interest and pays
  each minimum payment. The rest goes to the debt with the highest interest rate. Without debts, the card says „Keine
  Schulden“ (no debts).
- **„Erwarteter Überschuss bis Jahresende“.** The month of your last entry counts with the budget or with the amount
  in your book, whichever is higher, for each category.
- **„Tiefster Kontostand“.** The app starts with the balance of your current account and takes off the
  [payments that come back](see-where-your-money-goes.md#see-the-payments-that-come-back). With a budget, it also takes
  off the budget of your other expenses. Without a budget, these expenses aren't in the number, so the real balance
  will be lower.
- **Arrows.** An arrow down stands next to a surplus, a net worth or a balance below 0. At „Ausgaben im …“, the arrow
  only shows if you spent more or less than in the month before.
- **Where the cards lead.** „Einnahmen“, „Ausgaben“ and „Ausgaben pro Monat“ of the period and „Tiefster Kontostand“
  open „Jahresbericht“. „Ausgaben im …“ and „Unterschied zum Budget“ open „Übersicht“. „Nettovermögen“ opens
  „Kontenplan“. „Schuldenfrei in“ and „Ziel des aktiven Plans“ open your active plan. „Erwarteter Überschuss bis
  Jahresende“ opens „Forecast“. „Überschuss“ and the average of the last 3 months open nothing.
- **Bookmark.** The address in the browser keeps the period. When you load the page again, it shows the same months.

</details>

## Example

In the Testbuch, from January to November 2026, „Einnahmen“ shows 59.008 € and „Ausgaben“ 59.016 €. „Überschuss“ is
−9 €. That looks bad, but a large part went to the savings account. „Nettovermögen“ shows 41.469 €: 50.511 € in the
bank minus 9.042 € of debts. The app rounds each number by itself, so a difference of 1 € is normal.

## If something goes wrong

**A card shows „k. A.“ (not available)**

The app can't calculate the number. The small text on the card often says why:

| Text on the card | What to do |
| --- | --- |
| „Zinssatz oder Mindestrate fehlt“ (interest rate or minimum payment missing) | Tell Claude the interest rate and the minimum payment of each debt. |
| „Kein Plan aktiv“ (no active plan) | [Make a plan](create-a-plan-to-pay-off-debts.md) and approve it. |
| „Noch kein Monat abgeschlossen“ (no full month yet) | Choose a longer period, or wait until a month is over and import it. |

**A card shows „Kein Budget“ (no budget) or „Kein Plan“ (no plan)**

You have no active plan, or your plan is for other months. Select the card to start a plan.

**There's no chart, only „Noch zu wenige abgeschlossene Monate“ (not enough full months yet)**

Your period has fewer than 2 full months, for example „Letzter Monat“. Choose a longer period.

**The page says „Keine Buchungen im Zeitraum …“ (no entries in the period)**

The page shows only the year of your last entry, also when your book has earlier years. Select „Dieses Jahr anzeigen“
(show this year). For earlier years, see
[See where your money goes](see-where-your-money-goes.md#if-something-goes-wrong).

## Related features

- [See where your money goes](see-where-your-money-goes.md): find the categories and entries behind the numbers.
- [Plan to pay off debts](create-a-plan-to-pay-off-debts.md): get a plan that fills the cards of the outlook.
- [`/beancount:report`](../reference/commands/report.md): what the command does.
