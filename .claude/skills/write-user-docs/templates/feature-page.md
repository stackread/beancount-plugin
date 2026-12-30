# Template: feature page

A feature page is one task of the reader, in `docs/guides/<task>.md`. The title has the words that the reader
searches for: "Import a bank statement", not "The import".

| Part | What it holds | Leave it out when |
| --- | --- | --- |
| First paragraph | What the reader gets. The first sentence is a situation or a result that the reader knows. | Never |
| What you need | Everything that must be ready before step 1: a book, a file, a program. | Never. Without a need, write "Nothing but the plugin." |
| Steps | One action in each step. The exact text to type. What the reader sees after an important step. A choice as a list under its step. A second, small task of the same feature gets a `###` heading here. | Never |
| Example | One case with believable values from start to end: what the reader writes, what Claude answers, what is in the book. | Never |
| If something goes wrong | A problem in bold, in the words of the reader. Then the cause, if it helps, and what to do. Only from the [question hunt](../SKILL.md#question-hunt). | The hunt found nothing |
| Related features | One to three pages, each with the reason to go there. The page of the command comes last. | Never |

In "What you need", tell the reader that a Testbuch is enough to try the feature, when this is true.

````markdown
# <The task, in the words that the reader searches for>

<What you get, in two or three sentences. Start with the reader.>

## What you need

- <A book, a file or a program, with the link to the page that gives it.>
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough.

## Steps

1. <One action.>

   ```text
   <The exact text that the reader types>
   ```

   <What the reader sees now.>
2. <One action.> <A concept in one sentence, with a link:
   [How it works](../learn.md#<anchor>).>

## Example

<You write …, Claude suggests …, and your book has …>

## If something goes wrong

**<The problem, in the words of the reader>**

<The cause in one sentence. What to do.>

## Related features

- [<Feature>](<page>.md): <why the reader wants it now>.
- [`/beancount:<name>`](../reference/commands/<name>.md): <all options of the command>.
````
