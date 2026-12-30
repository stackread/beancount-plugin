---
description: Show the current state of your Beancount book — balances, net worth, account count, and recent changes.
---

Call the `book_status` tool and present the result to the user clearly: book name and location,
operating currency, number of accounts, net worth (assets + liabilities), net income, and the
list of recent commits. If no book exists yet, tell them to run `/beancount:onboarding`.

The result can have the lines "Not in the net worth" or "Not in the net income". Name each amount
of these lines to the user, with its account and its currency. Say that the amount is not in this
total. Give the reason: the book has no price for it in the currency of the book. Do not convert the
amount yourself.

If the user asked a specific question in `$ARGUMENTS` (e.g. "how much did I spend on food?"),
answer it by calling `run_query` or `balances` with an appropriate BQL filter rather than only
showing the summary.

Write each answer to the user with the rules of the skill `beancount-voice`.
