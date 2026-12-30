---
name: write-dev-docs
description: "Developers and agents: write, change or review a document that explains how the plugin is built. Use for dev/, an ADR, docs/agents/, CONTRIBUTING.md, SECURITY.md, CODE_OF_CONDUCT.md and THIRD_PARTY_LICENSES.md, and when a changed file, command or decision makes one of these documents wrong."
---

# Write docs for developers

**The reader** is a developer or an agent that changes the plugin. This reader knows code and does not know this
repository.

**The question of the reader** is always: "What is exactly true?" A text with two meanings is a defect.

**The style** is ASD-STE100, Simplified Technical English. Its 9 rules are in
[Developer text](../../../dev/language-standard.md#developer-text). Read them before you write. For a skill, `AGENTS.md`
and `CLAUDE.md`, also load the skill [`writing-for-agents`](../writing-for-agents/SKILL.md).

A text for the end user has another reader and another style: use
[`write-user-docs`](../write-user-docs/SKILL.md).

## Steps

1. Search with `grep` for each name, path, command and number that the change touches. List each document that the change makes
   new or wrong.
2. Read the source of truth of each fact: the code, the configuration or the ADR. Do not write a fact from memory.
3. Find the home of each fact, also for a text about something that exists. The entry is
   [`dev/README.md`](../../../dev/README.md). A new topic gets a section there. It gets its own file in `dev/` when it is longer
   than about 100 lines.
4. Write the text. Run each command that you add or change, when it changes nothing outside your clone.
5. Go through the [review list](#review-list). Give each item an answer. Run `tools/check.sh`.

## Rules

- **One home.** Each fact has exactly one home. Each other place that needs the fact links to the home, with at most one line
  of summary.
- **Leave details in the code.** The code and its docstrings are the home of parameters, messages and edge cases. The document
  tells what the code does not show: the reason, the parts, their order and the limits. Link to the end-user reference for the
  use of a command or an MCP tool.
- **Agree with the code.** Update each document that the change makes wrong. Each command, path, name and number in a changed
  document exists and is spelled as in the code.
- **Name new files.** When a change adds a file or a folder that a developer must know, add one line to the
  [structure of the repository](../../../dev/README.md#structure-of-the-repository).
- **Needs first.** Before the first step, name each program, version and right that the reader needs.
- **Keep the headings that have links.** When a section moves, its old heading stays with one line and a link to the new home.
- **Removed rules.** Do not use the identifier of a removed rule of a standard again.

### ADR

- A spec has one ADR. Its number is the number of the spec. Write a second decision of the same spec into that ADR.
- Do not change the decisions of an accepted ADR. Write a new ADR that changes it, and name the old ADR in its status line. A
  line in the old ADR that points to the new ADR is allowed.
- When the new ADR replaces the old one, write the old approach into its section "Considered Options". Then delete the old
  file.

## Diagrams

Make each diagram with the skill `diagram-design`. [`dev/diagram-style.md`](../../../dev/diagram-style.md) of this repository
is its effective style guide:

- Read that file directly. Skip the first-time setup of the skill and its search for a profile.
- The sizes in that file replace the type sizes of the skill.
- That file has the size of the picture, its folder, and the commands that write and check the PNG.

These rules apply to each diagram of the developer docs:

- A diagram uses the names of its source of truth. A diagram of a part that is not built says "Planned" and names the spec.
- After each change of the source of a diagram (`<name>.html`), render its PNG again and look at it. Commit both files.
- Draw a diagram when a text about more than 3 parts or steps needs their connections. Show the diagram as a picture in the
  section that explains it. A link alone is not enough.

## Review list

Each item is a "must" rule.

1. **True.** Each command, path, name and number exists and is spelled as in the code. You ran each changed command, or the pull
   request names the command that you did not run.
2. **Each wrong document is repaired.** Go through the list of step 1.
3. **One home.** Each fact has one home. Each other place has a link.
4. **One meaning.** Each thing has one word. Each sentence has one idea and stays inside the length of "Developer text".
5. **Right reader.** The document holds no text for the end user, and the end-user docs hold no text for developers.
6. **Links.** Each relative link and each anchor arrives, also a link from another document into this one.
7. **Diagrams.** Each PNG shows its source, and its text is readable.
8. **No personal data.** The repository is public.
