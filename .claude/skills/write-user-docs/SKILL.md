---
name: write-user-docs
description: "End users: write, change or review a text that a person who uses the plugin reads outside the app. Use for README.md, plugin/README.md, docs/ (without docs/agents/) and the issue forms, and when a changed command, tool, label or page of the app makes one of these texts wrong."
---

# Write docs for end users

**The reader** is a private person who keeps a household book with Claude. This person installs the plugin
and uses it. This person does not read code and knows no bookkeeping.

**The question of the reader** is always: "What can I do with it, and how do I do it?" Answer it in this order:
the feature first, then the steps.

This file is in Simplified Technical English, because agents read it. The pages that you write are not: they
have the [style](#style) of this skill. Follow this file and not the section "Developer text" of the language
standard.

## Steps

1. **List the texts.** Search with `grep` for the names, commands, files and labels that your change touches.
   List each text that the change makes new or wrong.
2. **Learn the facts from the product.** Read the command file in `plugin/commands/`, the tool in
   `plugin/mcp/beancount_mcp/server.py` or the page in `ui/`. When the page has steps, do the steps once with a
   Testbuch. Write down what you see after each step.
   Without the Claude desktop app, call the functions of `server.py` from a script, with `HOME` set to a temporary
   folder. Say in the pull request that you did not see the answers of Claude in the chat.
3. **Find the problems of real readers** with the [question hunt](#question-hunt).
4. **Find the [home](#one-home-for-each-fact) of each fact.** Then select the page type and its
   [template](#page-types). If a fact has two places today, keep the home and put a link into the other place.
5. **Write the page** in the [style](#style). Write a changelog entry into the
   [changelog fragment](../../../changelog.d/README.md), not into the changelog.
6. **Read the page as the reader.** Start at the title and follow each step with only the text of the page. Each
   place where you need knowledge from the code is a defect.
7. **Go through the [review list](#review-list).** Give each item an answer. Run `tools/check.sh`.
8. **List each changed document in the pull request.** If no document changed, write "none" and the reason.

## Style

- **Speak to the reader with "you".** Use contractions: "it's", "don't", "you'll".
- **Start with what the reader gets.** Then give the steps. The first sentence of a page is about the reader, not
  about the plugin.
- **One action in each step.** Start the step with the verb. Give the exact text that the reader types, in code
  format or in a code block.
- **After an important step, tell what the reader sees.** Then the reader knows that it worked.
- **Give all steps.** A step that is clear to you can be new to the reader, for example "open a new chat".
- **Explain a concept in one sentence, where the reader needs it,** with a link to "How it works".
- **Use everyday words.** Use a technical word only when the reader sees it on the screen or needs it. Explain it
  at its first use.
- **Write short sentences** with one idea each, in the active voice. Vary their length, so that the text sounds
  like a person who helps.
- **State facts in place of praise.** Promise only what the product does today. Say plainly what it cannot do
  and what is not tested.
- **Write a German label exactly as in the app,** with a short English explanation at its first use on the page:
  „Kontenplan“ (the list of your accounts). The [glossary](../../../dev/language-standard/glossary.md) has the
  terms.
- **Write the page in English, also the sentences that the reader types into the chat.** Claude understands each language.
- **Put a choice into a table or a list.** The reader looks for the one row that fits.
- **Use believable values in an example,** for example "12.40 EUR at the bakery". Take them from the Testbuch or make
  them up.

One word for one thing:

| Write | For | In place of |
| --- | --- | --- |
| app | The app "Haushaltsbuch" in the browser | page, report, UI |
| Claude desktop app | The program of Anthropic. Always write the full name. | app, Claude, desktop |
| folder | A folder on the computer. The name of a tool, a parameter or a file stays as it is. | directory |
| your book | The files with the entries of the reader | ledger, database |
| entry | One payment or income in the book. The pages in "Advanced" keep the words of the tools. | transaction, posting |
| change | One saved step in the history of the book, with its id | commit, revision |
| Testbuch | The example book with made-up data | demo, sample book |

### Before and after

Compare your text with these pairs. The left column is correct, but it is not for this reader.

| Before | After |
| --- | --- |
| "Put a payment into the book from a sentence, without a statement or a receipt." | "Paid cash at the bakery? Just tell Claude. It suggests an entry, you check it, and it's in your book." |
| "Read the list of recent changes that Claude shows. Find the change that you want to undo." | "Claude shows your latest changes, the newest one first. Tell Claude which one to undo, for example: *undo the newest change*." |
| "If the book is not valid after the undo, the plugin cancels the undo. The book does not change." | "**Claude says that the undo didn't work.** The plugin checks your book after each undo. If the check fails, it puts everything back. Your book is as it was before." |

## Structure of the docs

The end-user docs have these parts, in this order. Each part has one page type and owns one kind of fact.

| Part | Type | Path | Content |
| --- | --- | --- | --- |
| Get started | Tutorial | `docs/quick-start/claude-desktop.md` | The one way from the install to the first imported statement |
| Features | How-to | List: `docs/README.md`. Pages: `docs/guides/<task>.md` | The list of all features, and one page for each |
| How it works | Explanation | `docs/learn.md` | The concepts, for a reader who is curious. No task needs this part. |
| Reference | Reference | `docs/reference/commands/<name>.md` | What each command does |
| Advanced | Reference | `docs/reference/mcp-tools.md`, `docs/reference/environment.md` | The MCP tools and the environment variables, and each page that needs a terminal |
| Changelog | — | `docs/changelog.md` | What changed in each release. The release writes it. |

**Until #599 is built, the parts "Learn" and "Guides" stay in place of "How it works" and "Features".** Write a new
page for its new part now, and put it into the part of today that has the same path. In a link, use the new name of the part.

- The parts are complete. `tests/test_docs.py` checks the commands, tools and variables.
  - Each feature has a page and a line in the list.
  - Each concept has a heading in "How it works".
  - Each command, tool and variable has its place in Reference or Advanced.
- The docs cover one way to use the plugin: the Claude desktop app (Cowork, the new Claude experience, the
  **Code** tab). The install for Claude Code in a terminal is for developers.
  Its home is [Install for development](../../../dev/README.md#install-for-development).
- The index `docs/README.md` and the navigation `docs-site/navigation.json` have the same order. Add each new page
  to both. `docs/agents/` is for agents and is in neither.
- `README.md` is the landing page of the repository. The install steps are only in "Get started". `README.md` has
  these parts:
  - one sentence for the product, and the words "for private persons and households",
  - a link to "Get started",
  - one picture of the app,
  - three things that the reader can do, each with an example,
  - where the data is and what goes to Anthropic, in two short points with a link to "How it works",
  - the links for developers.

### One home for each fact

A fact lives in one home. Each other page has a link to it, with at most one line of summary. Then a change of the
product is a change in one place, and two pages cannot contradict each other.

| Kind of fact | Home |
| --- | --- |
| How to install, and the usual problems of the install | Get started |
| How to do a task, and what can go wrong | The feature page |
| What a concept is and why it exists | Its heading in "How it works" |
| What a command, MCP tool or variable does | Its place in Reference or Advanced |
| What changed in a release | `docs/changelog.md` |
| How to develop the product | [`dev/README.md`](../../../dev/README.md) |

## Page types

Use the template of the type. Keep the order of its parts.

| Page | Template |
| --- | --- |
| Feature page | [`feature-page.md`](templates/feature-page.md) |
| Get started | The parts of the feature page. Its result is the first imported statement. |
| Command page | [`command-page.md`](templates/command-page.md) |
| MCP tool, environment variable | [`reference-entry.md`](templates/reference-entry.md) |
| How it works | No template. Follow the next points. |

For "How it works":

1. Make a list of the concepts in your notes. For each one, write which concepts the reader must know first.
2. Order the sections so that each concept comes before its first use. If this is not possible, give only its name and a
   link.
3. Put concepts together that solve the same problem. Start with the overview, and go into detail later.
4. Show each concept at work with a short example from the Testbuch.
5. Put detail that a first reader can skip into a closed `<details>` block.

## Question hunt

Find what real readers ask before you write "If something goes wrong" or "Common questions":

1. Search the issues:
   `gh api -X GET search/issues -f q='repo:stackread/beancount-plugin is:issue <terms>'`.
2. Read the [changelog](../../../docs/changelog.md) and the changelog fragments. A thing that was renamed or moved causes
   the question "where is it now?".
3. Read the release commits: `git log --oneline --grep='release' -i`, and the tags: `git tag --list`.
4. Search the code of the feature for its messages and refusals. Each message that the reader can see is a
   possible problem. Claude tells it in its own words. So name the problem by what the reader notices, and quote no
   message.

Write only problems and questions that you found there. Put the one that most readers can meet first. If you found none, leave out the
section.

## Links and addresses

- In `docs/`, link only to files in `docs/`, with a relative path. The site publishes only this folder. For another
  file, use its GitHub URL, for example `https://github.com/stackread/beancount-plugin#readme`.
- Link each command to its page at its first use on a page.
- Keep the path of a page and the text of a heading where you can. Readers have bookmarks. A page that goes away gets
  a redirect. A heading that changes gets its old anchor as an empty HTML anchor before it: `<a id="old-anchor"></a>`.
  The steps, also for a new page or heading, are in [Keep the old addresses](../../../dev/README.md#keep-the-old-addresses).
- The start of the first paragraph is the description of the page for search engines. Write it in whole sentences that say
  what the page is about. Give each page a different first paragraph.

## Pictures of the app

- Put a picture at a step where the reader must find something in the app.
- Make it from the app of today with a Testbuch. When the app changes, make the picture again.
- Write the step so that it works without the picture. The alt text says what the picture shows.

## Diagrams

Make each diagram with the skill `diagram-design`. [`dev/diagram-style.md`](../../../dev/diagram-style.md) of this repository
is its effective style guide:

- Read that file directly. Skip the first-time setup of the skill and its search for a profile.
- The sizes in that file replace the type sizes of the skill.
- That file has the size of the picture, its folder, and the commands that write and check the PNG.

## Private data

The repository is public. Show only the Testbuch and made-up values. Name no person. Remove the name of the user from
each path.

## Review list

Items 1 to 9 are "must" rules. For item 10, repair the finding or write the reason into the pull request.

1. **Feature first.** The first paragraph says what the reader gets.
2. **Complete steps.** The needs come before the first step. Each step has one action. You did the steps once with a
   Testbuch, or the pull request names each step that you did not do.
3. **True.** Each command, label, path, file name and number is spelled as in the product. The page promises nothing
   that the product does not do.
4. **Each wrong text is repaired.** Go through the list of step 1.
5. **One home.** Each fact has one home. Each other place has a link.
6. **Right reader.** No sentence needs knowledge of the code or of bookkeeping. Text for developers is in `dev/`.
7. **Real problems.** Each problem and each question has a source: an issue, the changelog or the code.
8. **Links and pictures.** Each link and anchor arrives. An old address still works. Each picture shows the app of today
   and has an alt text.
9. **No private data.**
10. **Template and style.** The page has the parts of its template in their order. Read it aloud: it sounds like a person who
    helps, not like a manual.

The sources of this skill and their licences are in
[`THIRD_PARTY_LICENSES.md`](../../../THIRD_PARTY_LICENSES.md#adapted-texts).
