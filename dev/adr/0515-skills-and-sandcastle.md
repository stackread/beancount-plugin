# ADR 0515: Plan with the mattpocock skills, build with Sandcastle

Status: accepted, 2026-12-30. [ADR 0585](0585-copy-of-the-skills.md) changes decision 2.
[ADR 0591](0591-implement-spec-or-sandcastle.md) changes decision 1.
[ADR 0598](0598-two-writing-skills.md) changes decisions 2 to 4. Replaces the ADRs 0001, 0003, 0004, 0006, 0008, 0017, 0020, 0336,
0378 and 0408. Their files are deleted, and git keeps them: the last commit with them is `6214326`.
Spec [#515](https://github.com/stackread/beancount-plugin/issues/515), decisions D1, D2, D8 and D9.

## Context

This repository had a workflow of its own, `develop`. It grew from 2026-12-07 to 2026-12-20 in ten
ADRs, and became the package `stackread/agent-dev-workflow` with 8 skills and 4 scripts. Each gap of
a run added a rule: a coordinator session, a check-in, a resume hook, a script for the next actions,
a clean-up report. The developer had to maintain this workflow beside the plugin.

The workflow took its ideas from the skills of Matt Pocock and adapted copies of their text. The
plugin `mattpocock-skills` and [Sandcastle](https://www.aihero.dev/sandcastle) of the same author now
cover the way from an idea to the merge. Their author maintains them.

A trial built the tickets #482, #551 and #407 with Sandcastle. The developer was content with the
result and said yes to the removal on 2026-12-30.

## Decision

1. The repository plans with the skills of the plugin `mattpocock-skills` and builds with Sandcastle.
   A small change uses `/implement` in one session.
2. The skills come from the plugin, not from a copy. The repository has no skill of its own for the
   workflow.
3. The default of the author applies. An own decision is only in a place that the author gives for it:
   [`AGENTS.md`](../../AGENTS.md), [`docs/agents/`](../../docs/agents/) and
   [`.sandcastle/`](../../.sandcastle/). A new own decision needs a failure that happened in a real run.
4. The rules of this repository stay: the rules for `main`, the release, the security findings, the
   standards and the checks. Their home is in this repository, not in a skill.
5. Codex and Cursor do not need the workflow.

The new workflow is in [`dev/README.md`](../README.md#development-workflow).

## Reasons of the replaced ADRs

A reason that stays true keeps its rule. The other reasons have a new answer.

| ADR | Reason | Answer now |
| --- | --- | --- |
| 0001 | An agent read one long standard only in parts, and nothing checked the result. | Stays: the split standards with a load matrix. The CI runs `tools/check_ui_standard.py` and `tests/test_design_docs.py`. An agent runs `tools/ui_look.mjs`, because it needs a running page. These mechanisms come from `diagram-design` (REF-D1 to REF-D4 of [`references.md`](../design/references.md)). `/prototype` replaces the design phase. |
| 0001 | The developer selected the amount format "1.234,56 €". | Stays: the rules F-1 and F-14 of [`numbers.md`](../language-standard/numbers.md). |
| 0003 | An agent that works alone picks a default for each open question. So the developer gives input before and after the run. | `/grill-with-docs`, `/to-spec` and `/to-tickets` come before the run. The review of the pull request comes after it. The implementer asks with the label `needs-info`. |
| 0003 | Specs and tickets as files go stale and have no state. | Stays: they are GitHub issues. |
| 0003 | One command for all checks, also in the CI. Separate standards for design and for language. | Stays: `tools/check.sh`, `dev/design-standard.md`, `dev/language-standard.md`. |
| 0004 | The docs mixed two audiences, and a fact had more than one place. | Stays: the rules are in [`docs.md`](../language-standard/docs.md) and in [Rules for the developer docs](../README.md#rules-for-the-developer-docs). `tests/test_docs.py` checks the coverage. |
| 0006 | One review of the developer for each spec, not for each ticket. An agent merges after the approval in the session. | Stays: one spec branch and one pull request to `main`. |
| 0006 | The merge commit into `main` keeps one commit for each ticket. | Changed for a build with Sandcastle: its work branch is squash-merged, so `main` gets one commit for the spec. The reason: GitHub makes this commit and shows it as verified. With one session for each ticket, `main` keeps one commit for each ticket. |
| 0006, 0008, 0017 | A session must start, watch and archive the ticket sessions, also after a limit, and with the tools of each environment. | Gone: the main file of Sandcastle starts and ends its agents in one process. After an error, the developer starts it again. |
| 0020 | A ticket can describe an old `main`. | Stays: the session checks the open tickets against `main` before each start. |
| 0020 | A release of only some tickets of a spec never ends, because the coordinator waits for the others. | Gone: no session waits. A run builds the tickets with `ready-for-agent` and ends. The developer sees the open tickets of the spec and decides about them. |
| 0336 | Parallel specs took the same ADR number and wrote into the same section of the changelog. | Stays: an ADR has the number of its spec, and each change has a [changelog fragment](../../changelog.d/README.md). |
| 0336 | Parallel specs changed the same code, and one ticket was built again. | The rules for the overlap and the message to the other specs are gone. The developer decides which spec is in work. The check of the tickets against `main` finds a changed base. |
| 0336 | Each spec committed the shipped page, and the merges had conflicts. | Stays: only the release builds and commits the page. |
| 0336 | The standards have readers outside the workflow. | Stays: they are in `dev/`, not in a skill. |
| 0336 | A session forgets its state after a compaction, and old branches and sessions stay. | The hook for the facts and the clean-up report are gone. One ticket fits into one context. The session that ends a build deletes the branches. |
| 0336 | A release needs a procedure. | Stays: [Make a release](../README.md#make-a-release). [ADR 0513](0513-release-with-each-merge.md) changed its start. |
| 0378 | Small findings became full specs, or stopped the main work. | Stays: a finding is an issue with the label `finding`. The developer sorts it with `/triage`. |
| 0408 | Two copies of the workflow drift apart. | Gone: there is no copy. |
| 0408 | No merge queue: the ruleset of `main` asks for a pull request, the required checks and "up to date". A review of each merge of `main` for lost changes covered the risk. | The ruleset stays. The review is gone. The full check runs again after each merge of `main`, and the developer approves again after a conflict. We accept the risk of a change that a merge without a conflict drops and no test finds. |

## Considered Options

- **The workflow `develop`, first as own skills, then as a read-only copy of the package.** We did
  this from 2026-12-07 to 2026-12-30, and dropped it. It had three phases with 14 steps, one session
  for each ticket and a coordinator session. The rules for the coordination grew with each run, and the
  package was a second product to maintain.
- **Keep `develop` beside the skills.** Not selected: an agent finds two ways of work, and each rule
  needs an exception.
- **A copy of the skills in `.claude/skills/`.** Not selected: a copy needs an update by hand and
  drifts from its source. ADR 0336 rejected a plugin for three reasons: a cloud session does not load the
  marketplaces of a repository, a repository cannot fix the version, and other agents do not read
  plugins. The plugins of the claude.ai account load in a cloud session. Decisions D2 and D16 accept
  the other two.
- **An own coordinator, levels of findings, stop cases and a check of each ticket in `main.mts`.** Not
  built, until a real run shows the need.

## Consequences

- An update of the plugin can change the way of work without a commit in this repository.
- The skills must be installed where a session runs. The repository does not bring them.
- Nothing starts an agent again after a usage limit or an error.
- `tests/test_no_workflow_package.py` fails for a leftover of the package.
- ADRs that stay can name `develop`, its steps, the coordinator and the classes K0 to K3. These names
  are history.
