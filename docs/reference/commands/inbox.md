# /beancount:inbox

## What it does

`/beancount:inbox` lets Claude answer the messages that you wrote on a draft of a plan in the app. The answer isn't in
the chat: Claude puts it on the draft, and you read it there.

<a id="when-to-reach-for-it"></a>

## When to use it

Use it after you wrote a goal or an answer on a draft. You don't have to type it: the draft shows „Chat öffnen“ (open the
chat), which opens the Claude desktop app with a prepared message. The command is in that message, and you only send it.
„Nachricht kopieren“ (copy the message) copies it, so that you can paste it into a Cowork task yourself.

You'd rather make your plan in the chat? Then you don't need this command. Just tell Claude your goal.

<a id="prerequisites"></a>

## What you need

- A book. If you don't have one yet, start with [`/beancount:onboarding`](onboarding.md).
- A message on a draft that Claude hasn't answered yet. If there's none, Claude tells you.

<a id="the-tasks"></a>

## The messages and their answers

Claude goes through your open messages, the oldest first. Each one gets one of these answers:

| Answer | What you do next |
| --- | --- |
| A question, with up to three answers to choose from. If Claude recommends one, it's the first. | Answer it on the draft, then send the prepared message again. |
| A proposal for your plan | Read it. You can approve it, or write what you want to change. |

Claude can only make a complete plan for paying off debts. If you wrote a different goal, the answer tells you so.

A proposal changes nothing in your book. In one case, Claude does write something: your book doesn't have the
interest rate or the minimum payment of a debt yet, you gave the values on the draft, and you confirmed them there.

While Claude works on a message, nothing else can change your book, so an import has to wait. This ends with the answer,
when you delete the draft, or after 30 minutes at the latest.

## It's working if

- Claude tells you in the chat for each draft if it left a question or a proposal.
- You see the question or the proposal on the draft.
- When you type `/beancount:inbox` again, Claude says that no message is waiting.

## Where it fits

One step between the app and the chat: you write on a draft, Claude answers with this command, and you read the answer
on the draft. You need it once for each message. [`/beancount:report`](report.md) opens the app.

For the curious, the [MCP tools](../mcp-tools.md) behind it:
[`list_claude_tasks`](../mcp-tools.md#list_claude_tasks), [`start_claude_task`](../mcp-tools.md#start_claude_task),
[`get_plan_draft`](../mcp-tools.md#get_plan_draft), [`ask_plan_question`](../mcp-tools.md#ask_plan_question),
[`save_plan_proposal`](../mcp-tools.md#save_plan_proposal),
[`complete_claude_task`](../mcp-tools.md#complete_claude_task), [`set_debt_data`](../mcp-tools.md#set_debt_data).

Feature: [Plan to pay off debts](../../guides/create-a-plan-to-pay-off-debts.md). Concept:
[where your drafts and messages are](../../learn.md#where-your-data-is).
