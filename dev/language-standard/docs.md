# Language standard: Documentation for end users

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. They have no identifiers: name the section when you refer to a rule.

They apply to each text that the end user reads outside the product: `README.md`,
`plugin/README.md`, `docs/` without `docs/agents/`, the issue forms in `.github/ISSUE_TEMPLATE/`
and the `description` of a command. The end user installs the product and uses it. The end user does
not read the code. The facts of this repository for `docs/` are in
[`dev/README.md`](../README.md#rules-of-this-repository-for-docs).

## Terms

| Term | Meaning |
| --- | --- |
| Home | The one place where a fact lives. Each other place links to it, with at most one line of summary. |
| Mode | A way to use the product. The end-user docs have one quick start for each mode. |
| Quick start | The shortest path from install to a first result, for the mode. |
| Learn | The concepts of the product, in learning order. Each concept has its home in a heading of Learn. |
| Guide | One task of the end user, with steps. |
| Reference | One entry for each command, MCP tool and environment variable. |
| Entry | The heading of one item in Reference. Its anchor is the name of the item. |

Use these words in this sense only. Say "entry", not "API doc". Say "home", not "main page".

## Structure of the end-user docs folder

The end-user docs have five parts. Each part owns one kind of fact.

| Part | Path | Owns | Links to |
| --- | --- | --- | --- |
| Quick start | `docs/quick-start/<mode>.md` | The shortest path from install to a first result, for the mode. | Learn for each concept, Reference for each command |
| Learn | `docs/learn.md` | What each concept is, why it exists, the order to learn it. | Reference for each command, tool and variable |
| Guides | `docs/guides/<task>.md` | The steps and the choices of one task. | Learn for each concept, Reference for each item |
| Reference | `docs/reference/` | What each command, tool and environment variable does. | Learn for the concept behind the item |
| Changelog | `docs/changelog.md` | What changed for the end user, for each release. A release writes it from the [changelog fragments](../../changelog.d/README.md). | The entry or the guide of the change |

`README.md` is a short landing page: an intro of at most 5 sentences, the architecture image,
"For users" and "For developers". "For users" links to the docs site and the quick start.
"For developers" links to the entry for developers, `dev/README.md`. The README has no install step
and no section for the licence. Facts live in `docs/`, not in the README.

Each mode of the product has one quick start. The quick starts are first in the index of
`docs/`, before Learn. The install for development is not a quick start: it lives in the entry
for developers, `dev/README.md`.

The index of `docs/` and the navigation of the docs site (`docs-site/navigation.json`) have the same
order: Quick start, Learn, Guides, Reference (the commands only), the advanced parts, Changelog. A guide that
needs a terminal goes into an advanced part. The Reference pages for the tools and the
environment variables go into an advanced part.

The quick start, Learn and Reference are complete: each mode has a quick start, each concept has
a home in Learn, and each command, tool and environment variable of the product has an entry.
Guides are extra. A guide is never necessary for completeness.

## One home for each fact

A fact lives in exactly one home. Each other page that needs the fact links to the home, with at
most one line of summary. Then a change of a behaviour is a change in one place, and the docs
cannot contradict each other.

| Kind of fact | Home |
| --- | --- |
| What a concept is and why it exists | Its heading in Learn |
| What a command, MCP tool or variable does | Its entry in Reference |
| How to do one task | Its guide |
| How to install and get a first result | The quick start |
| What changed in a release | `docs/changelog.md` |
| How to develop the product | [`dev/README.md`](../README.md) |

## Learn

Learn turns the concepts into one line of reading.

1. Make a list of the concepts in your working notes. For each concept, write the concepts that
   the reader must know first. Do not commit this list.
2. Order the sections so that the home of each concept comes before its first use. A mention of a
   concept before its home is a **forward mention**. If a forward mention stays in each order,
   give only the name and a link.
3. Group concepts that solve the same problem or that the reader uses together.
4. Go broad first: the first sections show several concepts at a low depth. Go deep later.
5. Teach a concept that unlocks most of the others in depth early.

The first section names the problems that the product solves. It is the only place in the docs
that sells. Each other page tells what is true.

### Problem-first arc

Each section of Learn follows this arc. The headings are free.

1. **The problem.** Something that the end user wants to do, in the words of the end user. Show
   what goes wrong without the concept.
2. **The concept.** Give it as the solution, with its term. Link to the concepts that it needs.
3. **The concept at work.** A short example that solves the problem. Use the demo data.
4. **What it unlocks.** One line that points to the sections that build on it.

Put depth that a first reader can skip into a collapsible block (`<details>`), closed by default.

## Guides

A guide is one task. Its title is the words that the end user searches for: "Import a Bank Austria
statement", "Use a book in a different directory".

Take the topics of guides from real questions: the [question hunt](#question-hunt). A topic that
you find when you go through the commands belongs in Reference.

Write each guide with [`docs-templates/guide.md`](docs-templates/guide.md). A guide explains no concept. It
links each concept to its home in Learn and each command to its entry in Reference.

The quick start has the shape of a guide. Its result is the first working result in the mode. It
needs no section of Learn.

## Reference

Reference tells what each item does, for a reader who knows the concepts. Write it by hand. Do not
generate it from docstrings.

Each item has exactly one entry: a heading whose anchor is the name of the item.

| Item | Source of truth | Entry |
| --- | --- | --- |
| Command `/beancount:<name>` | `plugin/commands/<name>.md` | A page in `docs/reference/commands/` with [`docs-templates/command-page.md`](docs-templates/command-page.md) |
| MCP tool | The tools in `plugin/mcp/beancount_mcp/server.py` | `docs/reference/mcp-tools.md`, with [`docs-templates/reference-entry.md`](docs-templates/reference-entry.md) |
| Environment variable `BEANCOUNT_*` | The code that reads the variable | `docs/reference/environment.md`, with [`docs-templates/reference-entry.md`](docs-templates/reference-entry.md) |

Each entry links to at least one heading in Learn. An entry describes. The reason and the teaching
live in Learn, behind a link.

The coverage check `tests/test_docs.py` fails when an item has no entry, or when
an entry names an item that does not exist.

## Command description

The `description` in the front matter of a command file is UI text. The end user sees it in
the list of commands. Its rules are in the [table of audiences](../language-standard.md#audiences).
Write one sentence: what the command does, with a verb first. The command page in Reference is the
home of the details.

## Command page

Each command has a page with [`docs-templates/command-page.md`](docs-templates/command-page.md). The page
does not copy the body of the command file: the end user selects a command, the end user does not
need its runbook.

The page helps the end user to remember that the command exists and when to use it. Four sections
make the page useful: "What it does", "When to reach for it", "Common questions" and "It's working
if". A page without the last two is not finished.

- **What it does.** One sentence for the job of the command. Then the one fact that makes the
  command different from what the end user expects. Write it as a plain sentence, not as a label
  such as "Important:".
- **When to reach for it.** Who starts the command (the end user types it, or the agent starts it
  when a task fits) and the boundary: "Use this when …". If a different command is similar, add
  "For … use `<other command>`."
- **Prerequisites.** Only if the command needs something first: data, a setup command, an export
  file, a tool. Omit the heading if not.
- **Free-form middle.** One to three short sections in the words of the command: the loop it runs,
  the result it makes, the choice it makes. Name its leading word, the word that the end user
  remembers.
- **Common questions.** Only questions from the [question hunt](#question-hunt). Each question in
  bold, the answer in the lines below. The most frequent question first. Omit the heading if the
  hunt found nothing.
- **It's working if.** What the end user sees when the command works. The end user can check each
  item without the code: a changed file, a number in a report, a message. Omit the heading
  if the signs are not clear.
- **Where it fits.** The role of the command (a step of a chain, a setup that runs once, a check
  that runs often, a command for any time) and the one or two commands next to it, each with the
  reason.

## Question hunt

Find the questions of real end users before you write "Common questions" or select a guide:

1. Search the issues with the name:
   `gh api -X GET search/issues -f q='repo:stackread/beancount-plugin is:issue <terms>'`.
   A question that comes twice is a question that the page must answer.
2. Read the changelog and the changelog fragments. Each item that was renamed, moved or changed
   causes the question "where is it now?".
3. Read the release commits: `git log --oneline --grep='release' -i`, and the tags:
   `git tag --list`.

Write only the questions that the hunt finds. A command with much discussion gets more questions.
A command with little discussion gets one, two or none. Do not invent questions to fill the
section.

## Rules for end-user text

- Write in English, with the rules for end users in the
  [table of audiences](../language-standard.md#audiences). Write steps as a numbered list.
- Give each command, file, path and variable exactly, in code format.
- In `docs/`, write relative links only to files of `docs/`. Each link and each anchor must
  resolve.
- For a file outside `docs/`, write its GitHub URL, for example
  `https://github.com/stackread/beancount-plugin#readme`. The docs site publishes only `docs/`.
- When you add a page to `docs/`, add it to the navigation of the docs site
  (`docs-site/navigation.json`).
- Use one word for one thing: the [terms](#terms) of this file and of the product.
- Put a choice into a table or a list, not into a paragraph. The reader looks for the one row that
  fits.
- Do not name a person. State the fact.
- Do not show real data of the end user. Use the demo data and anonymized fixtures.

## Steps of a change

1. List each text that the change makes new or wrong. Search with `grep` for the names, the
   commands, the files and the variables that the change touches.
2. Find the home of each fact that the change adds, changes or removes
   ([table](#one-home-for-each-fact)). If a fact has two places today, keep one home. Replace the
   other place with a link. If a fact has no home yet, make the home that this file names. Do not
   make a new kind of page.
3. Write each text with its template in [`docs-templates/`](docs-templates/). Write the changelog
   entry into the [changelog fragment](../../changelog.d/README.md), not into the changelog.
4. Go through the [review list](#review-list). Run `tools/check.sh`.
5. List each changed document in the PR. If no document changed, write "none" and the reason.

## Review list

Items 1 to 6 are "must" rules. Items 7 to 9 are "prefer" rules: repair the finding, or write the
reason into the PR.

1. **Coverage of the change.** Each document that the ticket names is updated. Each document that
   the change makes wrong is updated.
2. **Docs agree with the code.** Each command, tool, variable, path, file name and number in the
   changed docs exists and is spelled as in the code.
3. **One home.** Each fact has exactly one home. Each other mention is a link, with at most one
   line of summary.
4. **Right reader, right place.** End-user text is in the end-user docs or in
   `.github/ISSUE_TEMPLATE/`. Developer text is not in the end-user docs.
5. **Links.** Each relative link and each anchor resolves.
6. **No personal data, no real data of the end user.** The repository is public.
7. **Templates.** A command page, a guide and a reference entry follow their template, in the order
   of the template.
8. **Real questions.** "Common questions" holds only questions from the
   [question hunt](#question-hunt).
9. **Learn order.** A section of Learn starts with the problem. No concept is used before its home
   (forward mention).

## Sources and licence

This file and `docs-templates/` adapt text from the repository `github.com/mattpocock/skills` by
Matt Pocock (MIT licence):

- `.agents/writing-docs.md`, version 1.3.2: the page template for a command, the question hunt.
- `skills/in-progress/perfect-docs/` (`SKILL.md`, `learn.md`, `guides.md`, `reference.md`,
  `links.md`, `style.md`): the structure, the one-home rule and the checks. This skill is not in
  version 1.3.2. The adapted text is from the branch `main`, commit `adadb05` of 2026-11-30.
  This repository takes only its structure, its terms and its checks, because it is in progress.

The text came into this file from
the package `stackread/agent-dev-workflow` (MIT licence). The adapted text is the version to use in
this repository. The licence of the originals:

```
MIT License

Copyright (c) 2026 Matt Pocock

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
