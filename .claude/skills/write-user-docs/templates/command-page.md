# Template: command page

Each command has one page, `docs/reference/commands/<name>.md`. Its source of truth is
`plugin/commands/<name>.md`. The page tells what the command does and when to use it. The steps of a task are on the
feature page. The body of the command file is for Claude: do not copy it.

| Part | What it holds | Leave it out when |
| --- | --- | --- |
| What it does | One sentence for the job of the command. Then the one fact that the reader does not expect, as a plain sentence. | Never |
| When to use it | Who starts it: the reader types it, or Claude starts it when a task fits. Then the case that it is for. For a similar command, say when that one is better. | Never |
| What you need | A book, an export file, a program. | The command needs nothing |
| One to three free sections | The loop that it runs, the result that it makes, or the choice that it gives. The heading has the word that the reader remembers. | Never |
| Common questions | A question in bold, the answer in the next lines. Only from the [question hunt](../SKILL.md#question-hunt). | The hunt found nothing |
| It's working if | Signs that the reader can check without the code: an entry in the book, a number in the app, a message. | No sign is clear |
| Where it fits | Its role: a step of a chain, a setup that runs once, a check that runs often, or a command for any time. The one or two commands next to it, each with the reason. | Never |

The last line links to the concept in "How it works" or to the feature page. A page without this link is not finished.

```markdown
# /beancount:<name>

## What it does

<One sentence for the job. The one fact that the reader does not expect.>

## When to use it

<Type `/beancount:<name>`, or Claude starts it when a task fits. Use it when …>
<For …, use [`/beancount:<other>`](<other>.md).>

## What you need

- <A book, an export file, a program.>

## <The word that the reader remembers>

<The loop, the result or the choice.>

## Common questions

**<A question from the question hunt>**

<The answer.>

## It's working if

- <A sign that the reader can check.>

## Where it fits

<The role, and the commands next to it with the reason.>

Feature: [<the task>](../../guides/<task>.md). Concept: [<concept>](../../learn.md#<anchor>).
```
