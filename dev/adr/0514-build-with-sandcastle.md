# ADR 0514: Build a spec with Sandcastle, and start the CI only for what goes to main

Status: accepted, 2026-12-28. Replaces Q3 of [ADR 0016](0016-ci-macos-only-for-main.md): a push to
`spec/**` starts no run. Changes Q11 of [ADR 0021](0021-faster-tests.md), detail 2 of
[ADR 0512](0512-ci-macos-only-for-a-release.md) and one consequence of
[ADR 0006](0006-spec-branch-and-coordinator.md): see
[Text of other ADRs that this ADR changes](#text-of-other-adrs-that-this-adr-changes).
Spec [#514](https://github.com/stackread/beancount-plugin/issues/514), part C of roadmap #497.
Tickets #542 to #549.

Ticket #542 builds the CI triggers (Q27, E). The tickets #543 to #549 build the other decisions.
Until they are merged, this ADR describes their plan.

## Context

The workflow `develop` builds each ticket of a spec in its own session, with a coordinator session.
The developer wants to build the tickets with Sandcastle (`@ai-hero/sandcastle`) on the machine of
the developer. No question goes to the developer between the release of the tickets and the review.

The requirement of the developer: GitHub shows each commit on `main` as verified.

The facts of 2026-12-28, from the section "Facts" of the spec:

- `gh`, `uv`, `node`, `npm` and a sub-agent work in the Seatbelt sandbox of macOS. A heredoc fails.
- The full check failed twice in the sandbox, after 600 s and 649 s. 28 and 21 of 92 UI test files
  did not start in time.
- The tool `security` reads the login of `gh` outside the sandbox and not inside.
- The template of Sandcastle never reads the completion signal and never pushes.

Before this ADR, a push to `spec/**` and each pull request started a run of `tests`. No gate of
`develop` reads such a run. Only two steps of [`dev/README.md`](../README.md) waited for one.

UI class: K0. The change is to the build process.

## Decision

The identifiers are those of spec #514. The spec is the home of the details: the steps of the loop,
the states at a start, the labels and the rehearsal.

### CI

| # | Decision |
| --- | --- |
| Q27, F4, F20 | Only what goes to `main` starts the workflows `tests` and `pages`: a pull request with the target `main` and a push to `main`. `tests` also starts by hand. This applies to `develop` too. The release does not wait for a run of the PR into `release/<version>`. A small change does not wait for a run of the PR from its work branch. The PR to `main` runs the full check. |
| E | Finding #539: a fragment without a change in `plugin/` or `ui/` fails only in a pull request. Each other run prints a note. Finding #541: each pull request to `main` gets exactly one check of `tools/check_branch.py`. From `release/*`, it is the mode `release-pr`. From each other branch, it is the mode `fragment`. |

### Roles and rights

| # | Decision |
| --- | --- |
| Q16, F17 | A program on the machine of the developer, the main file `.sandcastle/main.mts`, controls the build. A local coordinator session starts it and waits for its result file. The session starts it with its own sandbox off, because Seatbelt cannot nest. `AGENTS.md` gets this exception. |
| Q18, Q11 | The agents have no GitHub token. The main file reads and writes the issues, pushes and merges, with the `gh` login of the developer. The prompt gets the ticket, the spec and only the comments of `b0r1sp`. |
| Q6 | The agents run in the sandbox without permission checks and with an open network. A deny list blocks `WebFetch`, `WebSearch`, `git push` and `gh`. |
| Q6, Q18, details of ticket #545 | `.sandcastle/.env` holds only the token of the agents, because Sandcastle gives each variable of this file to the sandbox. The test of the Keychain runs before the main file writes to GitHub. It passes only with the exit code 44 of `security`: each other code proves nothing. |
| Q14 | No author, committer, branch name, commit message or PR text names "Claude". |
| Q22, Q37 | The checkout is outside Dropbox. The files are in `.sandcastle/`, with an own `package.json`, a lock file and exact versions. |
| Q23, Q36 | One ticket is built at a time. The builder, the reviewer and the evaluation agent use the model `opus`. |
| F12 | The line "Build: Sandcastle" in a spec selects this path. Without the line, the main file refuses the spec. |
| F16 | No agent looks at a page in a browser. The spec PR says so. |

### Branches and commits

| # | Decision |
| --- | --- |
| Q25 | GitHub makes the commits that reach `main`. An agent commits on a work branch. Its PR is squash-merged into the spec branch. The spec PR gets a merge commit. |
| Q29, F1 | The branches are `spec/<spec-n>-<slug>`, `sandcastle/ticket-<n>-<slug>-r<round>` and `sandcastle/fragment-<spec-n>`. |
| Q13 | Each commit of the spec branch is verified before the PR to `main`. Otherwise the main file stops. |
| Q34 | The main file creates the spec branch. When the spec has a release impact, it also adds the changelog fragment. GitHub makes the commit of the fragment (contents API), so the main file needs no key and no local commit. The call "update branch" of GitHub brings `main` into it. The developer resolves a conflict in the editor of GitHub. When the editor refuses it, a local session resolves it, and the key of the developer signs the merge commit. |
| Q21, F5 | After the approval of the developer, a cloud session merges the spec PR and makes the release. |

### Loop

| # | Decision |
| --- | --- |
| Q3, Q32 | The labels `ready-for-agent` and `blocked-for-agent` control the build. The status of the issue shows the progress. A ticket stays open until the spec PR is merged. A ticket waits for each blocker in the dependencies of GitHub. When its section "Blocked by" names other blockers, the main file stops. |
| Q4, Q7, Q10, Q17, Q26, Q31, Q38 | Code reads four gates before a ticket merges: the report, the protected files, the selected tests and the review. The full check runs once for each round, in the CI of the draft PR to `main`. An evaluation agent puts each failure into one of four classes. The main file sends the tickets back until the CI is green. Only a critical finding stops the loop. |
| F7 | A state file keeps the round, the tries, the counters of equal failures, the commit that passed the gates and the order of class 3. A start after a crash compares it with GitHub and continues. |
| F7, details of ticket #544 | A person sent a ticket back when it has a merged PR, the label `ready-for-agent` and the status "Todo". The start then begins the next round, because the name of the work branch exists already. The tries count for one round. Without a state file, the round comes from the newest machine comment when the PR to `main` is open. A higher round in the name of a work branch of a ticket wins, also when only its PR exists. When none of them exists, the round is 1. |
| Q4, Q7, details of ticket #545 | Gate 1 also needs a commit of the ticket and no file without a commit. So the tests run on the content of the commit that passes. "At most three times" means one first run of the builder and three repairs. A usage limit or a crash of the builder ends the build and is no repair. |
| Q10, F9, F10, details of ticket #546 | The answer of the reviewer has the field `securityFinding`, as the report of the builder. Without it, a weakness could reach the text of a pull request as a "should" finding. The answer stands between two marks with a random code, so a quote of the diff is no answer. The builder and the reviewer share the sandbox. So the main file makes the worktree equal to the commit before gate 3 and before the review and gives the reviewer an empty home folder. The gates 1, 3 and 4 share the count of the repairs. |
| Q14, F3, details of ticket #546 | The push goes to the address of the repository in the config, with the login of `gh`: an agent can change the remote `origin`. The main file checks the commit of each merge, also of one that it finds at a start. The status "In review" comes last, so a start repeats an incomplete merge. A finding beside the ticket is a duplicate only when an open finding has the same title. The main file writes no comment on it: a start after a kill would write it again. The issue has only the parts that the report has: the problem and its source. |
| F7, details of ticket #545 | A lock file allows one main file for each spec. A start deletes worktrees, so no agent of another build may work in them. |
| F19 | In a finding of class 3, one ticket is the owner. It counts as a blocker of the other tickets. This order is stronger than "Blocked by" between the same two tickets. Otherwise both would wait. |
| E1 | The protected files are `.claude/`, `.mcp.json`, `.sandcastle/`, `.github/`, `AGENTS.md`, `CLAUDE.md`, `tools/check.sh` and `tools/set_commit_author.sh`. |
| E1, details of ticket #546 | `.claude/`, `AGENTS.md`, `CLAUDE.md` and `CLAUDE.local.md` are protected in each folder: an agent reads such a file as its instructions. |
| E2, E3 | A spec has at most 6 rounds. The builder has at most 3 iterations for each try. The idle timeout is 20 minutes. |
| E4 | A test file of the report must match a strict pattern, exist in `tests/` or `ui/src/`, and be no link. The main file quotes each name. |
| E5 | The main file starts only from a clean checkout of `main`. The main file and the coordinator never run code of a work branch outside the sandbox. |
| E6, E7 | The spec PR gets its lines "Closes #n" when it becomes ready. Only the CI run of the newest commit of the spec branch counts. |

### Start and proof

| # | Decision |
| --- | --- |
| Q12 | `develop` builds the tickets of this spec. |
| Q35 | The CI triggers apply to each path after the merge of this spec. The full logic applies to one real spec first, and to each spec from spec #515 on. |
| Q39, Q42 | The real spec is #453. Spec #514 closes after #453 is built. |
| Q40, F6 | A rehearsal with a throwaway spec proves the loop, after the merge and before the real spec. |

## Alternatives

- **A CI run for each push to `spec/**` and each pull request, as before.** Not selected: no gate
  of `develop` reads these runs. The PR to `main` repeats the check.
- **The coordinator adds the fragment with the first ticket that changes `plugin/` or `ui/`**
  (finding #539, option 2). Not selected: the fragment holds the level of the release from the
  start of the spec branch (C3 of [ADR 0513](0513-release-with-each-merge.md)).
- **The check stays as it was, and each session names the base** (finding #539, option 3). Not
  selected: a run by hand on a new spec branch would fail without a defect.
- **The full check in the sandbox before each ticket merges.** Not selected: it failed twice in the
  sandbox. UI test files did not start in time.
- **A GitHub App, or a token for the agents.** Not selected: an agent reads public text and has an
  open network. Without a token, it cannot write to GitHub.
- **A closed network in the sandbox.** Not possible: Seatbelt opens or closes the whole network, and
  a closed one cuts the API of the agent.
- **The key of the developer signs the commits of the agents.** Not selected: GitHub makes verified
  commits with a squash merge. Q34 has the one exception.
- **Docker or a cloud sandbox, and parallel tickets.** Out of scope of spec #514.
- **The template of Sandcastle without a change.** Not selected: it builds the wrong set of issues,
  does not read the blockers and merges a ticket that is not finished (roadmap #497).
- **The removal of `develop` in the same spec.** Not selected: `develop` stays until Sandcastle has
  built one real spec. Spec #515 removes it.

## Consequences

- A ticket PR of a spec has no CI run. The ticket session runs `tools/check.sh` itself, as before.
- A failure that only the CI shows appears first in the PR to `main`. To see it earlier, start a run
  by hand on the spec branch.
- GitHub starts no run when an open pull request gets the new target `main`. A push to its branch or
  a run by hand starts one.
- A pull request from `release-work/*` to `main` now fails with a message.
- A pull request from a branch `main` of a fork gets the check of its fragment.
- The agents can leak each file of the repository, which is public, and their own Claude token.
  The section "Security" of the spec has the full list.
- The build with Sandcastle needs macOS and the machine of the developer.

### Text of other ADRs that this ADR changes

The ADRs 0016, 0021 and 0512 have one status line each that points to this ADR. ADR 0006 keeps its
text.

| ADR | Text | Now |
| --- | --- | --- |
| [0006](0006-spec-branch-and-coordinator.md) | Consequences: the CI runs on each PR, also on a PR to a spec branch. | A PR to a spec branch has no run. |
| [0016](0016-ci-macos-only-for-main.md) | Q3: a push starts a run only on `main` and on `spec/**`. Other branches run through their pull request. | A push starts a run only on `main`. A pull request starts a run only with the target `main`. |
| 0016, 0021 and 0512 | Consequences: a ticket PR and a push to a spec branch run on Ubuntu, and a ticket PR shows the jobs `python (ubuntu-latest)` and `ui`. | A ticket PR and a push to a spec branch have no run. |
| [0021](0021-faster-tests.md) | Q11: a `concurrency` group cancels a superseded run on each ref except `main`. A second push to a spec branch cancels the older run. | The rule stays for a pull request and for a run by hand. A push to a spec branch starts no run. |
| [0512](0512-ci-macos-only-for-a-release.md) | Detail 2: the group of a run by hand has the part `manual-`, so that it and the run of a push to the same branch do not cancel each other. | The part is gone. A push starts a run only on `main`, and each run on `main` has its own group. |

## Sources

- Spec #514, sections "Decisions", "Security", "Facts" and "Review". Roadmap #497. Findings #539 and
  #541.
- [ADR 0016](0016-ci-macos-only-for-main.md), [ADR 0021](0021-faster-tests.md),
  [ADR 0512](0512-ci-macos-only-for-a-release.md), [ADR 0513](0513-release-with-each-merge.md).
- GitHub docs, "Events that trigger workflows", `pull_request`: without `types`, a run starts for
  `opened`, `synchronize` and `reopened`.
