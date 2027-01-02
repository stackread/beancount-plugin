# Plan to pay off debts

<a id="create-a-plan-to-pay-off-debts"></a>

You want to be free of a loan or a credit card bill. Claude makes a plan from the numbers in your book: how much you pay
each month, which debt goes first, and when you're done. Approve the plan, and it's your budget.

The plan always pays all the debts in your book. It's a calculation, not financial advice, and it doesn't count new
purchases with a credit card.

<a id="before-you-start"></a>

## What you need

- Your book with at least one full month of entries. The plan uses the average of your last three full months.
- Each debt as an account in your book, with what you still owe. One is missing? Tell Claude in the chat.
- The interest rate per year and the minimum payment per month of each debt, from your contract or bill.
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough. It has a loan and a credit card. Make
  up the rates.

## Steps

1. Tell Claude your goal in the chat:

   ```text
   I want to be free of debt in 2 years.
   ```

2. Give Claude the interest rates and minimum payments that it asks for. Claude shows them before it saves them.
3. Answer the other questions. The number of an answer is enough. Claude asks, for example, where extra money may come
   from: what's left each month, what you save, or expenses that you can lower.

   Some expenses don't come every month, for example a holiday. They aren't in the plan. If you have such expenses, Claude
   asks if half of what's left each month should stay free for them.
4. Read the proposal: the payment per month, the last month and the interest until then. It's only a draft. It
   changes nothing in your book. To change it, write for example "Take one year more".
5. Look at the draft in the app. Type [`/beancount:report`](../reference/commands/report.md), then select the draft in
   the menu, under „Plan“. A chart further down shows how each debt shrinks. The tables below it have a search field: for
   example, `miete` shows only the rent.

   [![The page of a draft: „Entwurf löschen“ and „Plan freigeben“ at the top right, the proposal of Claude under them, then the field „Nachricht“ and the numbers of the proposal](../images/app-plan-draft.png)](../images/app-plan-draft.png)

6. Select „Plan freigeben“ (approve the plan). There's no further question.

   „Aktiver Plan“ (active plan) opens, with a message. If you selected the wrong button, select „Rückgängig machen“
   (undo) in this message.

The plan is your budget from the first day of next month. Is it your first plan? Then you had no budget until now,
and the months before the plan stay without one. For these months, „Übersicht“ (overview) says „Dein Plan gilt ab …“
(your plan starts in …) and shows only what you spent and earned.
[What a plan adds](see-where-your-money-goes.md#what-a-plan-adds) lists what you see from the first month of the plan.

You can also approve the plan in the chat: tell Claude, check the preview and say yes. And you can have more than one
draft, for example to compare two dates. Each one has its own line in the menu.

<a id="write-the-goal-in-the-app"></a>

### Write to Claude in the app

You can write your goal and your answers in the app too. But the app can't start Claude: you send each message again in
the Claude desktop app.

1. In the menu, select „Neuer Plan“ (new plan). Write your goal into „Ziel“ (goal) and select „Plan erstellen“ (create
   the plan).

   [![The page „Neuer Plan“: the menu on the left with „Neuer Plan“ under „Plan“, then the fields „Beispiel (optional)“ and „Ziel“ and the button „Plan erstellen“](../images/app-new-plan.png)](../images/app-new-plan.png)

   The app opens a draft with the note „Wartet auf Claude“ (waits for Claude), and a new chat in the Claude desktop app.
   If your browser asks, allow it to open the chat.
2. Send the message that's ready in this chat. It has the command
   [`/beancount:inbox`](../reference/commands/inbox.md), which tells Claude to read your draft.

   We haven't tested if the new chat is in Cowork. If it's in **Chat**, the plugin doesn't run there. Then select
   „Nachricht kopieren“ (copy the message) on the draft, start a new Cowork task and paste the message there.
3. Go back to the draft and wait for Claude's question or proposal.
4. Answer with a button, for example „Antwort 1 senden“ (send answer 1), or in your own words. To change a proposal,
   write into „Nachricht“ (message) and select „Nachricht senden“.
5. Select „Chat öffnen“ (open the chat) and send the message there. Do this after each answer.

<a id="approve-the-plan-in-the-app"></a>
<a id="result"></a>

### After the approval

| You want to | Select |
| --- | --- |
| See the plan | „Aktiver Plan“ |
| See the next months with the plan | „Forecast“, under „Budget“. The dashed lines are the months to come. Below the chart, the tab „Monate“ (months) has the amount of each month. |
| Take the approval back | „Freigabe rückgängig machen“ (undo the approval) on „Aktiver Plan“. Your budget is as it was before the approval: with your first plan, you have none again. The draft doesn't come back. |
| Delete a draft that you don't need | „Entwurf löschen“ (delete the draft) on the draft. The app asks you once more, because the draft doesn't come back. |

## Example

In a Testbuch from December 2026, you owe 8,633.12 EUR for the loan and 408.82 EUR on the credit card. You make up the
rates: 5.9 % and at least 285 EUR per month for the loan, 13.5 % and 50 EUR for the card. The plan may use what's left
each month and everything that you save.

The proposal for 2 years: 410 EUR per month from January 2027. The card has the higher interest, so it goes first and is
paid in April 2027. The loan is paid in December 2028. The interest until then is 559 EUR.

## If something goes wrong

**Claude says that there's not enough money for the minimum payments**

Allow Claude to use more money, for example what you save. One large transfer to your savings can also make your average
month look tight. In the Testbuch, allow the whole amount that you save.

**The plan ends later than I wanted**

The money that you allowed isn't enough for your date, so you get the earliest month that works. Allow more money, and
Claude calculates again.

**The draft stays at „Wartet auf Claude“**

Select „Chat öffnen“ and send the message there. No chat opens, or Claude doesn't know the command in it? Then select
„Nachricht kopieren“ and send the message in a new Cowork task.

**I can't approve the draft**

The button is missing while a message waits for Claude. If the app shows an error, your draft may be too old: a plan can't
start in a month that has already begun. Ask Claude to calculate it again.

## Related features

- [See where your money goes](see-where-your-money-goes.md): find expenses that you can lower.
- [`/beancount:inbox`](../reference/commands/inbox.md): everything about the command that reads your messages.
