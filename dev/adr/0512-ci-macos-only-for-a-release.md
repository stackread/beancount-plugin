# ADR 0512: CI on macOS only for a release

Status: accepted, 2026-12-28. Replaces Q2 of [ADR 0016](0016-ci-macos-only-for-main.md) and Q6 of
[ADR 0359](0359-vitest-5-and-ui-on-macos.md). macOS no longer runs for a push to `main` and for
each pull request to `main`. Replaces in part Q5 and Q11 of [ADR 0021](0021-faster-tests.md),
Q10 of [ADR 0408](0408-switch-to-agent-dev-workflow.md) and one line of
[ADR 0336](0336-workflow-review-parallel-specs-and-releases.md): see
[Text of other ADRs that this ADR replaces](#text-of-other-adrs-that-this-adr-replaces).
Spec [#512](https://github.com/stackread/beancount-plugin/issues/512), decision A3. Ticket #518.
Detail 2 is changed by [ADR 0514](0514-build-with-sandcastle.md): no `manual-` in the group of a run.

## Context

The workflow `tests` (`.github/workflows/tests.yml`) has two jobs, `python` and `ui`. Since ADR
0016 and ADR 0359, both jobs ran on Ubuntu for each run. They also ran on macOS for a push to
`main` and a pull request to `main`.

Facts of 2026-12-28, from the section "macOS in the CI" of spec #512:

- `main` had 4 required status checks: `python (ubuntu-latest)`, `python (macos-latest)`,
  `ui (ubuntu-latest)` and `ui (macos-latest)`.
- GitHub often cancels a macOS job after about 15 minutes, because no hosted runner takes it. A
  cancelled required check blocks a merge into `main`.
- Of the last 40 runs of the workflow `tests` before 13:00 UTC, 10 had macOS jobs. 8 of these 10
  failed. No run without macOS failed, and 2 of them were cancelled.
- The review of the spec read 5 of the 8 failed runs: 52295646425, 52291649007, 52291044164,
  52248683150 and 52206968531. In each one, GitHub cancelled a macOS job with 0 steps after 15
  to 19 minutes. Each job that ran passed.

The cause of the failed runs is the queue of the hosted macOS runners, not the code. It is the
cause 1 of ADR 0016 ("The job was not acquired by Runner of type hosted"). The rule of ADR 0016
made the failures fewer, but each spec PR, each finding PR and each release PR still had two
macOS jobs.

The spec also repairs finding #506. UI class: K0. The change is to the CI only.

## Decision

| # | Decision |
| --- | --- |
| A3 | The macOS jobs run only for a pull request whose head branch starts with `release/`. Each other pull request and each push has only the two Ubuntu jobs. |
| A3 | Only `python (ubuntu-latest)` and `ui (ubuntu-latest)` are required status checks of `main`. The two macOS jobs are not required status checks. |
| A3 | The developer rejected the removal of all macOS runs. Reason: a hosted runner is a fresh machine, as the machine of an end user. A release must pass on it. |

The details from the review of the spec:

1. **Matrix.** In both jobs, the matrix has `macos-latest` only when
   `startsWith(github.head_ref, 'release/') || github.event_name == 'workflow_dispatch'` is
   true. `tests/test_ci_matrix.py` reads `tests.yml` as text and fails on another expression.
2. **Manual start.** `tests.yml` has the trigger `workflow_dispatch`. A run that the developer or
   an agent starts by hand has the macOS jobs. It verifies a repair of a macOS failure on a
   branch, before a release. The concurrency group of such a run has the part `manual-` after
   the name of the workflow. So it does not cancel the run of a push to the same branch, and a
   push does not cancel it.
3. **Owner of the macOS run of a release.** The agent of the release waits for
   `python (macos-latest)` and `ui (macos-latest)` of the release PR. It runs a cancelled job
   again. On a failure, it stops and asks the developer. The agent does not merge the release PR
   before both jobs pass. The step is in [`dev/README.md`](../README.md#make-a-release), section "Make
   a release".
4. **Step of the developer.** The developer removes `python (macos-latest)` and
   `ui (macos-latest)` from the required status checks of `main` before the merge of the spec PR
   of spec #512. The run of that PR has no macOS job, and a required check that never runs
   blocks the merge.

## Alternatives

- **macOS for each pull request, without a required check.** Not selected: each pull request
  then waits for the macOS queue and often shows a red cross for a cancelled job. A red cross
  without a meaning hides a real failure. ADR 0016 rejected the same idea with
  `continue-on-error`.
- **A second workflow that runs cancelled jobs again.** Not selected: it adds a workflow with
  write permission on the runs, and it puts more jobs into the queue that is the cause. The
  agent of the release runs a cancelled job again, only for a release.
- **No macOS run at all.** Rejected by the developer: an end user on macOS installs each
  release. Without a macOS run, a problem that only macOS shows reaches the end user first.

## Consequences

- A spec PR, a finding PR and a fast-lane PR to `main` run on Ubuntu only. A ticket PR and a
  push to a spec branch already did. A problem that only macOS shows appears first in the
  release PR, or in a run that the developer or an agent starts by hand.
- A push to `main` has no macOS job. The merge commit of a release ran on macOS as the release
  PR.
- A release takes longer when GitHub cancels a macOS job: the agent of the release runs the job
  again and waits.
- The two macOS jobs are not required status checks. The rule "do not merge the release PR before both
  jobs pass" is a step of the release, not a setting of GitHub.
- A pull request from a fork whose head branch starts with `release/` also has the macOS jobs.
  The jobs get no secret and no write permission, as each job of a pull request from a fork.
- The real test of the new matrix is the spec PR of spec #512: its run has no macOS job. A
  ticket PR cannot show the change, because its base is the spec branch.

### Text of other ADRs that this ADR replaces

Only the ADRs 0016 and 0359 get a status line that points to this ADR. The ADRs 0021, 0336 and
0408 keep their text. The lines are the lines of each file on 2026-12-28, with the new status
line in the ADRs 0016 and 0359.

| ADR | Lines | Text | Now |
| --- | --- | --- | --- |
| [0016](0016-ci-macos-only-for-main.md) | 29 to 30, 47 to 48 | Q2: macOS runs for a push to `main` and for a pull request to `main`. A problem that only macOS shows appears first in the spec PR. | macOS runs for a pull request from `release/*` and for a run that the developer or an agent starts by hand. Such a problem appears first in the release PR. |
| [0359](0359-vitest-5-and-ui-on-macos.md) | 48 to 49, 69 to 71 | Q6: the job `ui` runs on macOS for a push to `main` and a pull request to `main`. | The job `ui` keeps the matrix of the job `python`, with the new rule. The other decisions of ADR 0359 stay. |
| [0021](0021-faster-tests.md) | 44, 56 | Q5: the rule "macOS only for `main`" of ADR 0016 stays. Q11: the job `python` runs on "Ubuntu, plus macOS for `main`". | "macOS only for a release" for both jobs. |
| [0408](0408-switch-to-agent-dev-workflow.md) | 23 | Q10: the ruleset of `main` has "the 4 required checks". | The ruleset has 2 required status checks, the two Ubuntu jobs. The other parts of Q10 stay. |
| [0336](0336-workflow-review-parallel-specs-and-releases.md) | 194 | The ruleset of `main` stays with "the 4 required checks". | The ruleset has 2 required status checks, the two Ubuntu jobs. |

## Sources

- Spec #512, sections "Decisions" (A3), "macOS in the CI" and "Review". Finding #506.
- The runs 52295646425, 52291649007, 52291044164, 52248683150 and 52206968531 of
  `.github/workflows/tests.yml`, read by the review of the spec on 2026-12-28.
- [ADR 0016](0016-ci-macos-only-for-main.md), [ADR 0021](0021-faster-tests.md),
  [ADR 0359](0359-vitest-5-and-ui-on-macos.md).
