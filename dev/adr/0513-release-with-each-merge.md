# ADR 0513: A release with each merge, with the version from the changelog fragment

Status: accepted, 2026-12-28. Replaces Q13 (start and version of a release) of
[ADR 0336](0336-workflow-review-parallel-specs-and-releases.md). Also replaces its rejected
alternative "A release with each spec merge, and a version from the commit". Replaces the squash merge into `main`
of a fast-lane PR and of a finding PR: step F4 of `develop`, and decision 1 (Q1) of
[ADR 0378](0378-findings-beside-main-work.md).
Spec [#513](https://github.com/stackread/beancount-plugin/issues/513). Tickets #535, #536 and #537.

## Context

Until this ADR, only the developer started a release, with `/release`. A release held many specs:
0.4.0 held 26. Between two releases, an end user got no change and no repair. An agent proposed the
version from the lines "Release impact" of the merged specs, and the developer confirmed it.

The facts of 2026-12-28:

- `main` was at commit `76a4377`, version 0.5.1. It had the tags `v0.2.0` to `v0.5.1`. The tag workflow made the tags `v0.5.0` and
  `v0.5.1`. Its 10 listed runs passed.
- `release.yml` tags the pushed commit when its `plugin.json` has a version without a tag and the
  first parent has another version. `tests/test_release.py` has a test for this rule.
- The commits "Release 0.5.0" (`f33bcf5`) and "Release 0.5.1" (`3b9b261`) are from a cloud session.
  GitHub shows them as not verified (`unknown_key`). The squash commits of the PRs #498 to
  #504 have the account of the developer as the author and GitHub as the committer. GitHub shows
  them as verified. Each of their titles ends with "(#<pr>)".
- The ruleset of `main` has these rules: a PR, zero approvals, the merge methods "merge"
  and "squash", "up to date" before a merge, and no bypass. Its 2 required status checks are
  `python (ubuntu-latest)` and `ui (ubuntu-latest)`. The macOS jobs are not required.
- The release PR #507 (0.5.0) merged while both macOS jobs of its run were cancelled later. So only
  the steps of the release keep C10.
- After spec #512, the macOS jobs and the flags `--page --page-run` run only for a PR from
  `release/*`. The macOS jobs also run for a run that is started by hand
  ([ADR 0512](0512-ci-macos-only-for-a-release.md)).
- `main` has 3 merges "Merge commit from fork" of security advisories. Their
  fragments were `9901.md`, `9902.md` and `9903.md`. Their commits had no check run
  in the private fork. The push to `main` started a run of `tests` for each merge.
- Read from the plugin docs, not tested: Claude Code takes the version from `plugin.json` first. It
  replaces the installed copy only when that version changes.
- Seen on the machine of the developer: the installed plugin was 0.4.0 while 0.5.1 was the newest
  release.

UI class: K0. The change is to the release tool, the checks, the rules for agents and the developer
docs.

## Decision

The identifiers are those of spec #513. The developer decided them on 2026-12-28.

| # | Decision |
| --- | --- |
| C1 | The level of the fragment sets the version. One release raises exactly one number of `X.Y.Z`. With several fragments, the highest level counts, one time. The home of the levels is [`changelog.d/README.md`](../../changelog.d/README.md#levels). |
| C2 | A merge that changes a file in `plugin/` or `ui/` gets a fragment and a release, also when the end user sees nothing. `ui/` is the source of the shipped page. Another merge gets no fragment and no release. |
| C3 | The level is in the first line of the fragment, `Impact: major`, `Impact: minor` or `Impact: patch`, without a default. The coordinator of a spec writes it when it creates the spec branch, from the line "Release impact" of the spec. In the fast lane and in a finding fix, the session writes it. |
| C4 | A release follows each merge into `main` that brings a fragment: a spec PR, a fast-lane PR, a finding fix and a security advisory. The release is its own PR from `release/<version>`. |
| C5 | A confidential security fix has the fragment `<GHSA-id>.md`, with the level patch or higher. Its entry tells the effect for the end user, not the way of an attack. |
| C6 | A change that the end user cannot see has the entry "Changes inside the plugin. Nothing that you see is different." No entry starts with "For developers:". |
| C7 | One approval of the developer covers the merge and the release. The question names the version. When the version differs later, the agent stops and asks again. |
| C8 | The release PR merges with a merge commit. The agent commits on `release-work/<version>`, and a PR from it is squash-merged into `release/<version>`. So GitHub makes both commits and shows them as verified, and the tag workflow tags the merge commit. |
| C9 | Releases are serialized. While `changelog.d/` on `main` holds a fragment, an agent merges only the release PR or a repair PR of the open release. The developer can merge a security advisory at each time. |
| C10 | A cancelled macOS job is run again, at most 3 times. Then the agent asks the developer. A release PR does not merge before both macOS jobs pass. |
| C11 | The home of the release steps is [`dev/README.md`](../README.md#make-a-release), section "Make a release", also after `/release`. `AGENTS.md` says so. The skills stay as they are until spec #515. This repairs finding #523. |
| C12 | The reasons of ADR 0336 stay true. The developer approves each release and sees the level in the PR. The changelog keeps its version headings, because the version comes from `tools/release.py`, not from a commit. Only the start changes. The developer no longer selects which changes a release holds. |
| C13 | The marketplace takes the plugin from `"source": "./plugin"`, as before. Spec #529 holds the idea of another source. |
| C14 | The end user still selects "Check for updates". Spec #530 holds the idea of a notice about a new release. |
| C15 | The proof is the tests of the tickets and the first real release under the new rule. |
| C16 | Each check of the release runs before the merge: `tools/release.py --next-version`, the macOS jobs, and the checks of the shipped page. So the release PR repeats checks that passed. |
| C17 | A repair PR of the open release repairs a release that fails after the merge. A session that finds an open release tells the developer. With an approval, it finishes the release. |
| C18 | A check in the CI covers the content of a release PR: only the version, the deleted fragments, the new section of the changelog and the shipped page change ([Checks of a branch](../README.md#checks-of-a-branch)). |
| C19 | Before the spec PR of spec #513 merges, `changelog.d/` on `main` holds no fragment. Release 0.5.2 emptied it, with the rules before this ADR. |
| C20 | A fast-lane PR and a finding PR merge into `main` as the release PR: with a merge commit, and with the work branches `ticket-work/<n>-<slug>` and `finding-work/<n>-<slug>`. A squash merge is for the development branches. A spec PR does not change: its ticket PRs are squash-merged into the spec branch. |

## Alternatives

- **A release only on `/release`.** Not selected: changes and repairs wait on `main`, and the end
  user does not get them.
- **A patch release for each spec.** Not selected: a merge that changes no file in `plugin/` or `ui/`
  ships nothing, and a new feature is not a patch. C1 and C2 replace this first answer.
- **A tag or a branch as the marketplace source.** Not in this spec: the path of the end user in the
  Claude desktop app is not tested with a `git-subdir` source. In the trial of 2026-12-28, an update
  did not arrive there. Spec #529 holds the idea and the trial.
- **A squash merge of the release PR into `main`.** Not selected: the developer wants the history of
  each PR on `main`.
- **A plain merge commit, with the release commit of the agent on `release/<version>`.** Not
  selected: GitHub shows the commit of a cloud session as not verified.

## Consequences

- An end user can get each change directly after its merge. The number of releases rises.
- Between a merge and its release, no other agent merges into `main`. A cancelled macOS job makes
  this time longer.
- A release and a small change need one more PR than before, for the work branch.
- The path with a work branch (C8, C20) is not tested before the first real release under this rule.
- On a branch that changes `ui/`, the check of the shipped page needs a build in the working tree
  first. The reason: only the release commits the page. Step 3 of the release has the commands.
- The skills `release`, `develop` and `write-docs` say other things until spec #515. The section
  "Release with each merge" of [`AGENTS.md`](../../AGENTS.md#release-with-each-merge) wins over them.
- A spec branch that started before this spec has a fragment in the old format, or none. Its check
  fails once after the merge of `main`. Its coordinator then adds the line `Impact:` or the fragment
  of C6.

## Sources

- Spec #513, sections "Decisions", "Facts behind the decisions" and "Review". Roadmap #497. Findings
  #523 and #506. Specs #512, #515, #529 and #530.
- [ADR 0336](0336-workflow-review-parallel-specs-and-releases.md),
  [ADR 0512](0512-ci-macos-only-for-a-release.md).
