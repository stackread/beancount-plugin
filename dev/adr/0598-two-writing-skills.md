# ADR 0598: One writing skill for each reader

Status: accepted, 2026-12-30. Changes decisions 2 to 4 of [ADR 0515](0515-skills-and-sandcastle.md) and
decisions 1 to 3 of [ADR 0585](0585-copy-of-the-skills.md).
Spec [#598](https://github.com/stackread/beancount-plugin/issues/598), decisions D1 to D3.

## Context

The plugin has two groups of readers. The end user asks what a feature does and how to use it. The developer
and the agents need exact facts. The language standard gave the style ASD-STE100 to both. So the end user read short,
dry sentences, and concepts before features. The rules for the docs were in three files, and no skill named them.
An agent had to find them.

## Decision

1. The repository has two writing skills of its own: `write-user-docs` for the end user, in plain and friendly English,
   and `write-dev-docs` for developers and agents, in ASD-STE100. This changes decision 2 of ADR 0515.
2. ADR 0515, decision 3 asks for a failure in a real run before a new own decision. Here the reason is a decision of the
   developer (D2). The wrong statements in the docs of 2026-12-30 show the need.
3. The two skills are the home of the rules for the docs. The standards stay in `dev/`. This changes decision 4 of ADR
   0515: these rules of the repository now have their home in a skill. The nine rules of "Developer text" stay in the
   language standard, because each agent reads that file.
4. `.claude/skills/` holds the unchanged copy of the 27 skills and the two own skills. `skills-lock.json` names only the
   copied skills. The rule "do not change by hand" applies only to them. The two own skills are one more place for own
   decisions. This changes decisions 1 to 3 of ADR 0585.
5. An agent that does not load skills finds both files through their path in `AGENTS.md`, the language standard and the
   files of Sandcastle.
6. A section whose rules moved keeps its heading and a link, so that an old link arrives.

## Considered Options

- **The skill `write-docs` of the old workflow** (ADR 0515 removed it). It had one style for both readers. Not selected
  again: the end-user docs then sound like a specification.
- **One skill with two parts.** Not selected: an agent reads both styles and mixes them.
- **Install `technical-writer` and `perfect-docs`.** Not selected: they have parts that do not fit, for example templates for
  an API and a runbook, and they do not know this repository. The two skills take only the parts that fit.
- **The rules in the language standard, with a link from each skill.** Not selected: the rules then have two homes, and an
  agent must open more files.

## Consequences

- An update of the copied skills does not change the own skills. Ticket #614 tested this on 2026-12-30 in
  a temporary clone, with three copied skills that were out of date.
- `tests/test_writing_skills.py` fails for a third own skill. A new one needs a decision.
- `dev/language-standard/docs.md` keeps the old addresses and the licence notice. It holds no rule.
