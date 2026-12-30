# ADR 0562: Start the CI only for what goes to main

Status: accepted, 2026-12-29. Replaces Q3 of [ADR 0016](0016-ci-macos-only-for-main.md): a push to
`spec/**` starts no run. Changes Q11 of [ADR 0021](0021-faster-tests.md), detail 2 of
[ADR 0512](0512-ci-macos-only-for-a-release.md) and one consequence of
ADR 0006 (now [ADR 0515](0515-skills-and-sandcastle.md)): see
[Text of other ADRs that this ADR changes](#text-of-other-adrs-that-this-adr-changes).
Spec [#515](https://github.com/stackread/beancount-plugin/issues/515), decision O7. Ticket #562.
The number is the number of the ticket, because spec #515 plans a second ADR for the workflow (D9).

## Context

A push to `spec/**` and each pull request started a run of the workflow `tests`. Each push and each
pull request started a run of the workflow `pages`. For a merge into another branch than `main`,
only two steps of [`dev/README.md`](../README.md) waited for such a run. The pull request to `main`
runs the same full check again.

Two findings of spec #513 are about the same runs:

- #539: the check of a branch failed on a new spec branch, because the changelog fragment is there
  before the first change in `plugin/` or `ui/`.
- #541: a pull request from `release-work/*` to `main` got neither the check of its fragment nor
  the check of its content.

UI class: K0. The change is to the CI only.

## Decision

1. Only these events start `tests` and `pages`: a pull request with the target `main`, and a push to
   `main`. `tests` also starts by hand, on each branch.
2. The release does not wait for a run of the pull request into `release/<version>`. A small change
   does not wait for a run of the pull request from its work branch.
3. A fragment without a change in `plugin/` or `ui/` fails only in a pull request to `main`. Each
   other run prints a note (#539).
4. Each pull request to `main` gets exactly one of the two checks of `tools/check_branch.py`. From
   `release/*`, it is the mode `release-pr`. From each other branch, it is the mode `fragment`
   (#541). A pull request from `release-work/*` to `main` always fails, and the message names the
   right target.

## Alternatives

- **A run for each push to `spec/**` and each pull request, as before.** Not selected: the
  pull request to `main` repeats the check.
- **Add the fragment with the first ticket that changes `plugin/` or `ui/`** (#539, option 2). Not
  selected: the fragment holds the level of the release from the start of the spec branch (C3 of
  [ADR 0513](0513-release-with-each-merge.md)).
- **Keep the check, and name the base in each session** (#539, option 3). Not selected: a run by
  hand on a new spec branch would fail without a defect.

## Consequences

- A pull request into a spec branch has no run. A failure that only the CI shows appears first in
  the pull request to `main`. To see it earlier, start a run by hand on the spec branch.
- GitHub starts no run when an open pull request gets the new target `main`. A push to its branch or
  a run by hand starts one.
- A pull request from a branch `main` of a fork gets the check of its fragment.

### Text of other ADRs that this ADR changes

The ADRs 0016, 0021 and 0512 have one status line each that points to this ADR. [ADR 0515](0515-skills-and-sandcastle.md)
replaced ADR 0006 later.

| ADR | Text | Now |
| --- | --- | --- |
| 0006 | Consequences: the CI runs on each PR, also on a PR to a spec branch. | A PR to a spec branch has no run. |
| [0016](0016-ci-macos-only-for-main.md) | Q3: a push starts a run only on `main` and on `spec/**`. Other branches run through their pull request. | A push starts a run only on `main`. A pull request starts a run only with the target `main`. |
| 0016, 0021 and 0512 | Consequences: a ticket PR and a push to a spec branch run on Ubuntu, and a ticket PR shows the jobs `python (ubuntu-latest)` and `ui`. | They have no run. |
| [0021](0021-faster-tests.md) | Q11: a second push to a spec branch cancels the older run. | The rule stays for a pull request and for a run by hand. A push to a spec branch starts no run. |
| [0512](0512-ci-macos-only-for-a-release.md) | Detail 2: the group of a run by hand has the part `manual-`, so that it and the run of a push to the same branch do not cancel each other. | The part is gone. A push starts a run only on `main`, and each run on `main` has its own group. |

## Sources

- Spec #515, decision O7. Findings #539 and #541.
- GitHub docs, "Events that trigger workflows", `pull_request`: without `types`, a run starts for
  `opened`, `synchronize` and `reopened`.
