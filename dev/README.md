# Developer docs

This is the entry for developers of the Beancount plugin and for the agents that work for them.
The docs for end users are in [`docs/`](../docs/README.md).

## Development workflow

The developer plans each change with the skills of Matt Pocock in
[`.claude/skills/`](../.claude/skills/). `/implement-spec` or Sandcastle builds a spec, and `/implement` builds
a small change. The reasons are in the ADRs [0515](adr/0515-skills-and-sandcastle.md)
and [0585](adr/0585-copy-of-the-skills.md).

| Situation | Call |
| --- | --- |
| Plan a new change | `/grill-with-docs <request>`, then `/to-spec` |
| Check a UI design before the build | `/prototype`, during `/grill-with-docs` |
| Review a spec (optional) | `/review-spec <spec-n>` ([when](../AGENTS.md#review-of-a-spec-before-its-tickets)) |
| Cut a spec into tickets | `/to-tickets <spec-n>` |
| Build a spec in the session where you start it, in the cloud or on a computer | `/implement-spec <spec-n>` ([rules](../AGENTS.md#build-a-spec-with-implement-spec)) |
| Build a spec on a Mac, with a sandbox and a review for each ticket | [Build a spec with Sandcastle](#build-a-spec-with-sandcastle) |
| Start this build on the Mac from the cloud session of the spec | [Start the build from a cloud session](#start-the-build-from-a-cloud-session) |
| Build a small change | `/implement <n>` in a new session ([Merge a small change](#merge-a-small-change)) |
| Sort the findings | `/triage` |
| Review a diff | `/code-review <base>` |
| Collect improvements after a session | `/retro` |

Three pictures show the way of a spec from the request to the merge into `main`.

**Plan.** The developer and a session clear the request and write the spec. The session then
[recommends the review or not](../AGENTS.md#review-of-a-spec-before-its-tickets). In the optional review, a fresh subagent
reads the spec, the session repairs the clear errors, and the developer decides on the other findings. In a roadmap, the session
of the spec does the review and takes these decisions itself. After the approval of the tickets, the session prepares the
build: it creates the spec branch and the work branch, compares the tickets with `main`, and sets `ready-for-agent` on the
tickets of this build.

[![Plan: /grill-with-docs clears the request, /prototype can test a UI design, and a small change goes to /implement. For a spec, /to-spec writes it, /to-tickets cuts it into tickets, and the session prepares the build. Between /to-spec and /to-tickets, the optional step /review-spec lets a fresh subagent review the spec, and the developer decides on the findings](flow-plan.png)](flow-plan.png)

**Build.** There are two ways, and the developer selects one. Both build each ticket that is not blocked, in parallel,
and merge it into the work branch. The place of the review is different: `/implement-spec` reviews all tickets once at
the end, and Sandcastle reviews each ticket before its merge. Sandcastle also ends after 10 rounds. A ticket with an open
question gets `needs-info` and does not stop the other tickets.

[![Build: with /implement-spec, one session selects the tickets that are not blocked, subagents implement and merge them, and /code-review reviews all tickets at the end. With Sandcastle, each round has a planner, an implementer and a reviewer for each ticket, and a merger. Both ways end with the work branch](flow-build.png)](flow-build.png)

**Finish.** The end is the same for both ways. The session repairs only critical problems and each change that the developer
wants ([Repairs after a build](../AGENTS.md#repairs-after-a-build)). A larger repair is a ticket for the next build.

[![Finish: the work branch is squash-merged into the spec branch, and a pull request to main starts the full CI. The session checks the result. A critical problem or a wanted change goes to a repair on a new work branch. After the approval of the developer come the merge into main, the release and the clean-up](flow-finish.png)](flow-finish.png)

The rules for this work are in [`AGENTS.md`](../AGENTS.md#work-with-the-mattpocock-skills). For all other points, the
default of the author of the skills applies. Add an own rule only after a failure in a real run, or when the developer
decides it. The settings of the skills are in
[`docs/agents/`](../docs/agents/). The standards for all changes are the
[design standard](design-standard.md) and the [language standard](language-standard.md).

Each PR to `main` gets a merge commit
([`AGENTS.md`](../AGENTS.md#release-with-each-merge)), so that `main` keeps the history of
each PR. When the merged branch has a changelog fragment, the same session makes the release directly after the merge
([Make a release](#make-a-release)).

`.claude/settings.json` has one `SessionStart` hook. At each start, resume, compaction and clear of a
session, it runs [`tools/set_commit_author.sh`](../tools/set_commit_author.sh) (spec #512, decision
A7):

- In a cloud session, the environment variable `CLAUDE_CODE_REMOTE` is `true`. The script then
  writes `user.name`, `user.email` and `commit.gpgsign false` into the local git config. The name
  and the address are the line "Commit author" of [`AGENTS.md`](../AGENTS.md#way-of-working).
- The reason: the container has the author "Claude", and a commit must not name Claude. So the
  developer also rejected the committer "Claude" with the signature of the session. The cost: the commits
  are not signed, and GitHub shows them as not verified.
- On the computer of the developer, the script changes nothing.
- The rules for the agent and for the commits of a cloud session are in [`AGENTS.md`](../AGENTS.md#way-of-working).

The rules for a finding are in [`AGENTS.md`](../AGENTS.md#work-with-the-mattpocock-skills), point
"Problem beside the task", and in its section [Security findings](../AGENTS.md#security-findings).

### Set up

| Part | Where | What you do |
| --- | --- | --- |
| Skills | `.claude/skills/` | Nothing. They come with the clone. Type `/` in Claude Code to see them. |
| Own skills | [`write-user-docs`](../.claude/skills/write-user-docs/SKILL.md), [`write-dev-docs`](../.claude/skills/write-dev-docs/SKILL.md), [`review-spec`](../.claude/skills/review-spec/SKILL.md) | Nothing. An agent starts the two writing skills by itself. Only you start `/review-spec`, except for a [spec in a roadmap](../AGENTS.md#review-of-a-spec-before-its-tickets). An agent that does not load skills reads them through their path. |
| Settings of the skills | [`docs/agents/`](../docs/agents/), [`AGENTS.md`](../AGENTS.md#agent-skills) | Nothing. `/setup-matt-pocock-skills` ran already. |
| Plugin `diagram-design` | [`github.com/cathrynlavery/diagram-design`](https://github.com/cathrynlavery/diagram-design), version 2.6 | Only to draw a diagram: [Diagrams](#diagrams) |
| Tools for the development | your computer | [Install for development](#install-for-development) |
| Sandcastle | [`.sandcastle/`](../.sandcastle/) | For the build of a spec on a Mac: "Set up, one time" in [Build a spec with Sandcastle](#build-a-spec-with-sandcastle) |

When the plugin `mattpocock-skills` is installed too, Claude Code shows each skill two times. Turn the
plugin off for the work in this repository.

**Update the copied skills.** The author's tool [`skills`](https://skills.sh/mattpocock/skills) made the copy.
[`skills-lock.json`](../skills-lock.json) names the source and the commit of each copied skill. The three
own skills are not in this file: change them by hand. The author adds and changes skills often, so do
an update as a small change of its own:

1. Run the update in the root directory:

   ```bash
   npx skills@latest update --project --yes --no-telemetry
   ```

2. Read the diff. A skill runs with all rights of the agent. The diff must not change an own skill.
3. Compare the templates in `.claude/skills/setup-matt-pocock-skills/` with `docs/agents/`.
4. Run `tools/check.sh`, and open the pull request.

### Merge a small change

A small change is one ticket without a spec, or the fix of a finding. It needs a spec instead in each
of these cases: it needs more than one session or a design decision, it adds a new view or a new
element ([kinds of change](language-standard.md#load-matrix)), or it touches an area of an open spec.

Before step 1, the issue exists and the developer approved it. For a ticket, write its text into a
file outside the repository and create it:
`gh api repos/stackread/beancount-plugin/issues -f title='<title>' -F body=@<file> -f 'labels[]=ticket'`.

The agent commits on a work branch. The rule and the names of the branches are in
[`AGENTS.md`](../AGENTS.md#release-with-each-merge). The reason: GitHub then makes each commit that the change puts on
`main`, and shows it as verified. The commands show the names of
a ticket. For the fix of a finding, use `finding` and `finding-work`.

1. Create the branch from `main` without a commit: `git fetch origin main`, then
   `git push origin origin/main:refs/heads/ticket/<n>-<slug>`.
2. Create the work branch: `git fetch origin ticket/<n>-<slug>`, then
   `git checkout -B ticket-work/<n>-<slug> origin/ticket/<n>-<slug>`. Build, check and review the
   change there with `/implement`. A change in `plugin/` or `ui/` needs a
   [changelog fragment](../changelog.d/README.md). Run `tools/check.sh`: it must pass. Push it:
   `git push -u origin ticket-work/<n>-<slug>`.
3. Open a PR from the work branch into `ticket/<n>-<slug>`. Write its text into a file outside the
   repository first:
   `gh api repos/stackread/beancount-plugin/pulls -f title='<title>' -f head=ticket-work/<n>-<slug> -f base=ticket/<n>-<slug> -F body=@<file>`.
   No CI run starts for it ([Tests](#tests)): `tools/check.sh` passed in step 2. Squash-merge it:
   `gh api -X PUT repos/stackread/beancount-plugin/pulls/<pr>/merge -f merge_method=squash`. GitHub
   deletes the work branch.
4. Open the PR from `ticket/<n>-<slug>` to `main`:
   `gh api repos/stackread/beancount-plugin/pulls -f title='<title>' -f head=ticket/<n>-<slug> -f base=main -F body=@<file>`.
   Its body starts with `Closes #<n>`. Give the developer the URL.
5. For a repair after this, do steps 2 and 3 again.
6. Merge the PR with [the steps of a release](#before-the-merge), from step 1.

#### Bring `main` into the branch

There is no merge queue: the ruleset of `main` asks for a branch that is up to date. We accept one risk: a merge
without a conflict can drop a change, and no test finds it.

Use the call "update branch" of GitHub for the PR to `main`, so that GitHub makes the merge commit:
`gh api -X PUT repos/stackread/beancount-plugin/pulls/<pr>/update-branch`. Then run
`git fetch origin <branch>` and check it out: `git checkout -B <branch> origin/<branch>`.

With a conflict, the call fails. A squash merge cannot resolve it, because it does not record `main`
as a parent. For a spec branch, stop and ask the developer. For a branch `ticket/*` or `finding/*`,
make the branch again from the new `main`:

1. Create the work branch from `origin/ticket/<n>-<slug>`, as in step 2. Run
   `git merge origin/main` there, resolve the conflict, run `tools/check.sh`, commit and push. In
   `plugin/mcp/beancount_mcp/webui/`, take the side of `main`: the release builds the page again.
2. Delete the branch: `git push origin --delete ticket/<n>-<slug>`. GitHub closes its PR.
3. Do steps 1, 3 and 4 again. The new PR names the closed PR.

### Build a spec with Sandcastle

[Sandcastle](https://www.aihero.dev/sandcastle) builds the tickets of one spec in rounds, in
sandboxes on the computer of the developer. The rules for the session that prepares and ends the
build are in [`AGENTS.md`](../AGENTS.md#build-a-spec-with-sandcastle). The pictures in
[Development workflow](#development-workflow) show the flow. The next picture shows what happens after an error.

[![Errors: an error in one ticket is logged and the next round plans it again; an error of the planner or the merger ends the run, and the developer starts it again](sandcastle-errors.png)](sandcastle-errors.png)

Sandcastle does not try a failed step again. `main.mts` catches an error of one ticket and continues with the other
tickets. It does not catch an error of the planner or of the merger, so the program ends. Without the local session of
[Start the build from a cloud session](#start-the-build-from-a-cloud-session), nobody gets a message about the end.

| Error | What Sandcastle does | What stays |
| --- | --- | --- |
| Usage limit or network error of an agent | The agent fails at once. The next round can fail for the same reason. | The commits on the branch of the ticket |
| An agent gives no output for 10 minutes | The agent fails. The option `idleTimeoutSeconds` in `main.mts` changes the time. | The commits on the branch of the ticket |
| The install of the packages of `ui/` in a sandbox fails or takes more than 15 minutes | The ticket fails before its implementer starts. | The branch of the ticket |
| The plan of the planner has a wrong form | The run ends. | All merged tickets |
| The merger fails | The run ends. The next start plans each ticket that is still open again. | The branches of the tickets |
| The process stops, or the computer starts again | The run ends. The next start removes the old locks in `.sandcastle/locks/`. | The branches, and the changes without a commit in `.sandcastle/worktrees/` |
| Not sufficient memory or disk space | Sandcastle does not check this before the start. The step that needs it fails. | The same as for the error of this step |

The log of each agent is in `.sandcastle/logs/`.

The files are in [`.sandcastle/`](../.sandcastle/). They are the template
`parallel-planner-with-review` of Sandcastle with the own decisions of
[spec #515](https://github.com/stackread/beancount-plugin/issues/515). S7, S10 and Q1 also apply to a build with
`/implement-spec`:

| Decision | What | Place |
| --- | --- | --- |
| S1 | The sandbox is Seatbelt. | `.sandcastle/main.mts` |
| S2 | The template is `parallel-planner-with-review`. | `.sandcastle/main.mts` |
| S3 | The label of a ticket for the agents is `ready-for-agent`, not `Sandcastle`. | The prompts in `.sandcastle/` |
| S4 | The agents run the short tests of the change. `tools/check.sh` does not run in the sandbox. | The prompts in `.sandcastle/` |
| S5 | Each new sandbox installs the packages of `ui/`. | `.sandcastle/main.mts`, `onSandboxReady` |
| S6 | The reviewer uses the standards of this repository. | `.sandcastle/CODING_STANDARDS.md` |
| S7 | An issue has one of the statuses Draft, Backlog, Todo, In progress, In review and Done. | [Statuses](../docs/agents/issue-tracker.md#statuses), `.sandcastle/main.mts`, `.sandcastle/review-prompt.md` |
| S8 | The implementer sets `needs-info` when it needs an answer. | `.sandcastle/implement-prompt.md` |
| S9 | The GitHub token of the agents has access only to the issues of this repository. | `.sandcastle/.env`, not in git |
| S10 | A fresh subagent can review the spec before `/to-tickets`. The review is optional. | [`AGENTS.md`](../AGENTS.md#review-of-a-spec-before-its-tickets) |
| Q1 | The work branch is squash-merged into the spec branch, so that `main` gets only verified commits. | [`AGENTS.md`](../AGENTS.md#release-with-each-merge) |
| R1 | When each ticket is blocked, the plan is empty and the run ends. | `.sandcastle/plan-prompt.md` |
| R2 | A ticket with `needs-info` gets no commit and no merge. | `.sandcastle/implement-prompt.md`, `.sandcastle/merge-prompt.md` |

This command shows the changes to the template. Commit `f39b53b` has the unchanged template:

```bash
git diff f39b53b -- .sandcastle
```

A change of an own decision updates this table and the pictures in the same pull request. An edit of
`.sandcastle/main.mts` needs the approval of the developer.

**Set up, one time.** The developer does these steps. Sandcastle needs macOS 14 or later for the
sandbox (Seatbelt).

1. Make a separate clone for Sandcastle. Keep no real book data in it.
2. Log in to the GitHub CLI with `gh auth login`. The main file sets the status In progress with
   this login, outside the sandbox.
3. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) for the
   agents. Select only the repository `stackread/beancount-plugin`, the permissions Issues (read and
   write) and Metadata (read), and a short lifetime.
4. Copy `.sandcastle/.env.example` to `.sandcastle/.env`. Write the token into `GH_TOKEN`, and the
   token of `claude setup-token` into `CLAUDE_CODE_OAUTH_TOKEN`. Git ignores the file.

**Start a build.** Do these steps in the clone before each start.

1. Run `git fetch origin`. Check out the work branch `spec-work/<n>-<slug>`. Sandcastle merges the tickets into the branch
   that is checked out.
2. Read the changes that an earlier build made to the files that run on your computer. `<commit>` is
   the commit of the last check. For the first check, it is `origin/spec/<n>-<slug>`.

   ```bash
   git diff <commit> -- .sandcastle .claude .github tools '*package.json' '*package-lock.json' '*.npmrc'
   ```

   Then list the files that are not in git. Remove each file that you do not know.

   ```bash
   git status --short --ignored
   ```

3. Check and compare the tickets ([`AGENTS.md`](../AGENTS.md#build-a-spec-with-sandcastle), step 2). Then set
   the label on the tickets of this run:

   ```bash
   gh issue edit <n> <n> --add-label ready-for-agent --remove-label needs-info
   ```

   This command must list only the tickets of this run:

   ```bash
   gh issue list --label ready-for-agent --limit 100
   ```

4. Install the packages of Sandcastle:

   ```bash
   npm --prefix .sandcastle ci
   ```

   Install the packages of `ui`. The merger runs the tests of `ui` in the clone.

   ```bash
   npm --prefix ui ci
   ```

5. Start the build in the root directory of the clone:

   ```bash
   .sandcastle/node_modules/.bin/tsx .sandcastle/main.mts
   ```

   Do not use `npx tsx`, which the comment in `main.mts` names. It does not find the fixed version in
   `.sandcastle/node_modules`.

The build ends when no ticket is left that is not blocked, or after 10 rounds. After an error, repair
the cause and start again with step 1. Then continue with step 3 of
[`AGENTS.md`](../AGENTS.md#build-a-spec-with-sandcastle).

#### Start the build from a cloud session

The cloud session of the spec cannot start a program on your Mac. A local session does it. The two sessions are
partners: the local session is not a subagent of the cloud session. They use GitHub to tell each other what
happens. The start does not use Remote Control, because the cloud session would then get access to the Mac.
**Not tested yet:** the first large spec tests these steps.

The picture shows only the exchange between the two sessions. The rounds inside Sandcastle are in the picture "Build" of
[Development workflow](#development-workflow).

[![Build loop: the cloud session writes the build into the spec on GitHub and sets the label. The local session on the Mac looks every 10 minutes, runs Sandcastle, pushes the work branch and reports with a comment and a message. The cloud session checks the result and prepares the next build when a ticket is still open](sandcastle-build-loop.png)](sandcastle-build-loop.png)

**You, one time for each spec:**

1. Do "Set up, one time" and step 1 of "Start a build" in the clone.
2. Open a local session in the clone. Name it `Build #<n>: <title>`.
3. Type this prompt:

   ```text
   /loop 10m Do the steps "The local session, at each look" in dev/README.md for spec #<n>.
   ```

4. Allow the commands of the first build when Claude Code asks. Keep the Mac awake and the session open.
5. When the spec is merged, tell the session to cancel the loop.

**The cloud session, for each build:**

1. Do steps 1 and 2 of [`AGENTS.md`](../AGENTS.md#build-a-spec-with-sandcastle), but set no label yet.
2. Show the developer the changes to the files that run on the Mac: the first command of step 2 of "Start a build",
   with `AGENTS.md CLAUDE.md dev/README.md` added. Wait for their yes. Without a change, ask nothing.
3. Write this section into the text of the spec. Add 1 to the number for each new build:

   ```markdown
   ## Build

   - Build: 1
   - Session: <title of the cloud session>
   - Work branch: spec-work/<n>-<slug>
   - Commit: <full SHA of the last commit of the work branch>
   - Tickets: #<n>, #<n>
   ```

4. Then set `ready-for-agent` on these tickets. This is the signal.
5. After the report, read the tickets and the work branch, and run `tools/check.sh`. For a ticket with `needs-info`,
   ask the developer, write the answer into the text of the ticket, and start the next build with step 1.
6. Investigate each problem and repair only the critical ones, without the developer
   ([Repairs after a build](../AGENTS.md#repairs-after-a-build)). A larger repair is a ticket for the next build.
7. When all tickets are closed, continue with step 3 of [`AGENTS.md`](../AGENTS.md#build-a-spec-with-sandcastle).
   When the CI of the pull request to `main` fails, do step 6 again.

**The local session, at each look:**

1. Read the section "Build" in the text of the spec. Stop this look when a run is active, when the section is
   missing, or when `b0r1sp` already wrote the comment "Build <number> started" or "Build <number> ended" on the spec.
2. Compare the open issues that have `ready-for-agent` with the line "Tickets". When they differ, stop this look.
3. Fetch the work branch and check it out. Its last commit must be the line "Commit". `git status --short --ignored`
   must list no unknown file. When one of them is wrong, start nothing and do only the report of step 6.
4. Write the comment "Build <number> started" on the spec. Do not name the computer. The comment stops a second
   start.
5. Do steps 4 and 5 of "Start a build". Run the build in the background.
6. When the run ends, push the work branch. Write the comment "Build <number> ended" on the spec: the closed tickets,
   the tickets with `needs-info` and the error, if there is one. Then send the same text as a message to the session
   in the line "Session". Do not start the same build again.

The limits:

- The build starts up to 10 minutes after the signal. Each look uses a small part of your usage.
- A closed session or a sleeping Mac starts nothing. A loop ends after 30 days.
- The cloud session cannot answer the local session without Remote Control. It does not need to: the next build is
  the answer.
- When the message does not arrive, tell the cloud session to read the comment on the spec.

### Rules for the developer docs

The rules are in the skill [`write-dev-docs`](../.claude/skills/write-dev-docs/SKILL.md).

### Diagrams

[`diagram-style.md`](diagram-style.md) is the style of each diagram, for the developer docs and for the user docs. It has the
colours, the fonts, the sizes, and the commands that write and check a PNG.

| Folder | Content |
| --- | --- |
| `dev/` | The HTML source of each diagram, also of a diagram for the user docs. The PNG files of the developer docs. |
| `docs/images/` | The PNG files of the user docs, and the pictures of the app. The docs site does not publish a source. |

**Set up.**

1. To draw a new diagram, install the plugin `diagram-design` in Claude Code:

   ```text
   /plugin marketplace add cathrynlavery/diagram-design
   ```

   ```text
   /plugin install diagram-design@diagram-design
   ```

   To change a diagram, you do not need the plugin: the source is one HTML file.
2. To write a PNG, install the packages of `ui` and Chromium: step 1 of the look step in [Tests](#tests). `npm ci` also
   installs the fonts Inter and Roboto Mono. They are dev dependencies of `ui`, so the built page and the plugin do not hold
   them.

After a change of a colour in `diagram-style.md`, run the contrast checker of the plugin. It must pass in both modes. The CI
does not run it, because the CI does not have the plugin:

```bash
python3 <folder of the plugin>/scripts/verify-contrast.py --style-guide dev/diagram-style.md
```

- `tools/render_diagram.mjs` writes a PNG. `tests/test_render_diagram.py` runs it on made-up sources. Without the packages of
  `ui` or Chromium, pytest skips the tests that open a page.
- `tools/check_diagrams.py` checks the width of the canvas, the size of each text and the size of the PNG.
  `tests/test_check_diagrams.py` runs it on each `dev/*.html` and on made-up sources.

## Make a release

A release brings the changes on `main` to the end user. Claude Code keeps an installed plugin on
its cached copy until the version in `plugin/.claude-plugin/plugin.json` changes. Each merge into
`main` that brings a changelog fragment gets a release, directly after the merge. One approval of
the developer covers the merge and its release (spec #513, ADR
[0513](adr/0513-release-with-each-merge.md)).

This section is the only source of the release steps
([`AGENTS.md`](../AGENTS.md#release-with-each-merge)).

- **Which merge gets a release:** a merge of a branch with a fragment. Each change of a file in
  `plugin/` or `ui/` has one
  ([Which change has a fragment](../changelog.d/README.md#which-change-has-a-fragment)).
- **Who writes the line `Impact:`:** the session of the spec, or the session of a change without
  a spec ([Line `Impact:`](../changelog.d/README.md#line-impact)). The line sets the level of the
  release ([Levels](../changelog.d/README.md#levels)).
- **The agent of the release:** the session that merges the PR into `main`. It is the session
  of the spec or of the small change. In the steps, "the agent" is this session.
- **The developer asks for a release:** the same steps apply. A session with a PR that is not merged
  starts at step 1. Each other session starts at [A release that is open](#a-release-that-is-open).
- **The developer names a version:** this is for version 1.0.0 only. The approval then names this version. In steps
  4.1, 6.3 and 7.2, `--next-version` must pass, but do not compare its version. Step 7.6 runs
  `uv run --project plugin python tools/release.py <version>`.

[`tools/release.py`](../tools/release.py) calculates the version and writes the changelog and the
version in the working tree. Its docstring tells what it does and when it stops. The workflow
[`release.yml`](../.github/workflows/release.yml) creates the tag and the GitHub release after the
merge of the release PR. A cloud session cannot create a tag (HTTP 403, #380).

The agent does not commit on `release/<version>`. It commits on the work branch
`release-work/<version>`. So GitHub makes each commit that the release puts on `main`, and shows it
as verified.

### Before the merge

1. **Agent: check that no release is open.**
   1. Run `git fetch origin main`.
   2. Run `git ls-tree --name-only origin/main changelog.d/`. It must print only
      `changelog.d/README.md`.
   3. If it prints a fragment, do not merge. Follow
      [A release that is open](#a-release-that-is-open).
2. **Agent: bring `main` into the branch and run the checks.**
   1. Get the history and the tags: `git fetch origin main --tags`. In a shallow clone, for
      example in a cloud session, run `git fetch --unshallow origin main --tags` instead.
   2. If `git log --oneline HEAD..origin/main` prints a commit, bring `main` into the branch:
      follow [Bring `main` into the branch](#bring-main-into-the-branch).
   3. Run `tools/check.sh`. It must pass.
3. **Agent: run the checks of the release PR now.** So a problem shows before the merge.
   1. Start the workflow `tests` by hand on the pushed branch. Only such a run and a release PR
      have the macOS jobs ([Tests](#tests)):
      `gh api -X POST repos/stackread/beancount-plugin/actions/workflows/tests.yml/dispatches -f ref=<branch>`.
   2. Read the run:
      `gh api "repos/stackread/beancount-plugin/actions/workflows/tests.yml/runs?branch=<branch>&event=workflow_dispatch&per_page=1" --jq '.workflow_runs[0] | [.id, .head_sha, .status, .conclusion] | @tsv'`.
      The run can appear some seconds later. Its `head_sha` must be the newest commit of the
      branch. Read it again until `status` is `completed`.
   3. Read the two macOS jobs of the run:
      `gh api repos/stackread/beancount-plugin/actions/runs/<run id>/jobs --jq '.jobs[] | select(.name | endswith("(macos-latest)")) | [.name, .status, .conclusion] | @tsv'`.
      Each `conclusion` must be `success`. For `cancelled`, follow
      [A cancelled macOS job](#a-cancelled-macos-job). For another value, repair the cause on the
      branch and start again at step 2.
   4. Build the shipped page: `npm --prefix ui ci`, then `npm --prefix ui run build:page`. Without
      this build, `--page` fails on each branch that changes `ui/`.
   5. Run `tools/check.sh --part ui --page --page-run`. It must pass. `--page-run` needs Chromium
      ([Tests](#tests)). Run only the part `ui`: the part `python` fails while the working tree
      holds the new build. It passed in step 2.
   6. Discard the build: `git checkout -- plugin/mcp/beancount_mcp/webui`, then
      `git clean -f plugin/mcp/beancount_mcp/webui`. Only the release commits it.
4. **Agent: get the version and list the open findings.**
   1. Run `uv run --project plugin python tools/release.py --next-version`. It prints the version.
   2. List each security finding of the session with the result of its probe
      ([`AGENTS.md`](../AGENTS.md#security-findings)). Write the list only in the session.
   3. List each finding of the code review that is not repaired, with the reason.
5. **Agent: ask for the one approval. Developer: answer in the session.** The question names the
   PR, the version, each security finding and each open review finding. Example of the answer: "approved: merge spec PR #n
   and release 0.6.0". A GitHub comment is not an approval.

   A branch without a fragment gets no release. For it, steps 3, 4.1, 6.3 and 7 to 14 do not run,
   and the question names no version.
6. **Agent: check again and merge.**
   1. Do step 1 again. If a release is open now, stop.
   2. If `main` moved, do step 2 again. A merge without a conflict keeps the approval. After a
      conflict that you resolved by hand, or after another change on the branch, ask for the
      approval again.
   3. Do step 4.1 again. If the version is not the approved version, stop and ask again.
   4. Read the newest commit of the PR and its merge state. The base must be `main`, and
      `mergeable` must be `true`:
      `gh api repos/stackread/beancount-plugin/pulls/<pr> --jq '[.head.sha, .base.ref, .mergeable, .mergeable_state] | @tsv'`.
      Then read its CI. Each `conclusion` must be `success`. Only the job `deploy` of `pages.yml` has
      `skipped`:
      `gh api repos/stackread/beancount-plugin/commits/<head sha>/check-runs --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'`.
   5. Merge with a merge commit:
      `gh api -X PUT repos/stackread/beancount-plugin/pulls/<pr>/merge -f merge_method=merge`.

### After the merge

Do the release directly after the merge. Each other step of the work, for example the deletion of the
old branches, comes after step 14 of this list.

7. **Agent: prepare the release on the work branch.**
   1. Do step 2.1 again.
   2. Run `git checkout --detach origin/main`. Then run
      `uv run --project plugin python tools/release.py --next-version`. If the version is not the
      approved version, stop and ask again.
   3. Look for old branches of this version:
      `git ls-remote --heads origin release/<version> release-work/<version>`. For each one, list
      its open PRs:
      `gh api 'repos/stackread/beancount-plugin/pulls?state=open&head=stackread:<branch>' --jq '.[] | [.number, .base.ref, .title] | @tsv'`.
      Without an open PR, delete the branch: `git push origin --delete <branch>`. With an open PR,
      follow [A release that is open](#a-release-that-is-open).
   4. Create the release branch without a commit:
      `git push origin origin/main:refs/heads/release/<version>`.
   5. Create the work branch from the same commit: `git fetch origin release/<version>`, then
      `git checkout -B release-work/<version> origin/release/<version>`.
   6. Run `uv run --project plugin python tools/release.py`. It checks the tag of the current
      version first. The date is today; `--date YYYY-MM-DD` sets another date.

      If the script stops because of the tag, run the command that its message names. Then run the
      script again. If it stops again, stop and tell the developer the message. The developer
      creates or repairs the tag by hand, on the commit that set the version.
8. **Agent: build the page and open the release PR.**
   1. Build the shipped page: `npm --prefix ui ci`, then `npm --prefix ui run build:page`.
   2. Run `tools/check.sh --page --page-run`. It must pass.
   3. Run `git status --short --ignored`. The shipped page `plugin/mcp/beancount_mcp/webui/` must be
      in the commit. This includes a new file `assets/<name>.js.gz` and the removal of a script that
      the build does not write any more.
   4. Commit all changes with the message "Release <version>" and the commit rules of
      [`AGENTS.md`](../AGENTS.md). Push: `git push -u origin release-work/<version>`.
   5. Write the text of the release into a file outside the repository. The text is the output of
      `uv run --project plugin python tools/release.py --notes <version>`.
   6. Open the PR from the work branch into the release branch:
      `gh api repos/stackread/beancount-plugin/pulls -f title='Release <version>' -f head=release-work/<version> -f base=release/<version> -F body=@<file>`.
   7. No CI run starts for this PR ([Tests](#tests)): the CI of the release PR runs the full check
      in step 9. Squash-merge it:
      `gh api -X PUT repos/stackread/beancount-plugin/pulls/<pr>/merge -f merge_method=squash`.
      GitHub writes the commit "Release <version> (#<pr>)" and deletes the work branch.
   8. Open the release PR:
      `gh api repos/stackread/beancount-plugin/pulls -f title='Release <version>' -f head=release/<version> -f base=main -F body=@<file>`.
9. **Agent: wait for the CI of the release PR.** Each job must pass, also the step "Content of a
   release PR" ([Checks of a branch](#checks-of-a-branch)) and the two macOS jobs. The macOS jobs are
   not required status checks of `main`, so GitHub does not block a merge without them.
   1. Read the run:
      `gh api "repos/stackread/beancount-plugin/actions/workflows/tests.yml/runs?branch=release/<version>&event=pull_request&per_page=1" --jq '.workflow_runs[0] | [.id, .head_sha, .status, .conclusion] | @tsv'`.
      Its `head_sha` must be the newest commit of `release/<version>`. Wait until `status` is
      `completed`.
   2. Read each job:
      `gh api repos/stackread/beancount-plugin/actions/runs/<run id>/jobs --jq '.jobs[] | [.name, .status, .conclusion] | @tsv'`.
      The list must hold the two macOS jobs, and each `conclusion` must be `success`. For a macOS
      job with `cancelled`, follow [A cancelled macOS job](#a-cancelled-macos-job). For another
      failure, follow [A release that fails](#a-release-that-fails).
   3. If `main` moved, do step 1.2 again. When `main` holds a fragment that `release/<version>` did
      not take, start again with steps 5 to 8 of [A security advisory](#a-security-advisory).
      Otherwise bring `main` into the release branch with the call "update branch" of GitHub for the
      release PR ([Bring `main` into the branch](#bring-main-into-the-branch)). Then do step 9
      again. If the call fails because of a conflict, close the release PR and delete its branch
      ([A release that is open](#a-release-that-is-open), step 3). Then start again at step 7.
10. **Agent: list each security finding since step 4.** With such a finding, stop and ask the
    developer.
11. **Agent: merge the release PR with a merge commit.** It needs no second approval:
    `gh api -X PUT repos/stackread/beancount-plugin/pulls/<pr>/merge -f merge_method=merge`. The
    answer holds the SHA of the merge commit.
12. **Agent: wait for the workflow `release.yml`.**
    1. Read its run on the merge commit until `status` is `completed`:
       `gh api "repos/stackread/beancount-plugin/actions/workflows/release.yml/runs?head_sha=<SHA of the merge commit>" --jq '.workflow_runs[0] | [.id, .status, .conclusion, .html_url] | @tsv'`.
    2. If `conclusion` is not `success`, read the failed job:
       `gh api repos/stackread/beancount-plugin/actions/runs/<run id>/jobs --jq '.jobs[] | [.name, .conclusion, .html_url] | @tsv'`.
    3. For a temporary cause, for example a network error, run the job again with the
       command of [A cancelled macOS job](#a-cancelled-macos-job).
    4. If it fails again, or the cause is in the merge commit, stop. Tell the developer the cause
       and the URL of the run. **Developer:** create the missing tag by hand.
13. **Agent: check the tag and the GitHub release.**
    1. Run `git ls-remote --tags origin "v<version>^{}"`. It must print the SHA of the merge commit.
    2. Run `gh api repos/stackread/beancount-plugin/releases/tags/v<version> --jq .html_url`. It
       must print the URL of the GitHub release.
14. **Agent: tell the developer the URL of the GitHub release.** The end user then selects "Check
    for updates" ([Get a new version](../docs/quick-start/claude-desktop.md#get-a-new-version)).

### A cancelled macOS job

GitHub cancels a macOS job when no hosted runner takes it. No workflow starts such a job again: it would need
write permission, and it would put more jobs into the same queue.

1. **Agent:** wait until the run is completed. Then run the job again:
   `gh api -X POST repos/stackread/beancount-plugin/actions/runs/<run id>/rerun-failed-jobs`. If the
   call fails, ask the developer to start the re-run.
2. **Agent:** read the jobs again with the command of step 3.3.
3. **Agent:** after 3 re-runs without a result, stop and ask the developer.

### A release that fails

These steps apply when a step from 7 to 11 fails. The release files are the two version files,
`docs/changelog.md`, `changelog.d/` and `plugin/mcp/beancount_mcp/webui/`.

- **The repair is inside the release files.** **Agent:** repair it on the work branch.
  1. If GitHub deleted the work branch, create it again: `git fetch origin release/<version>`, then
     `git checkout -B release-work/<version> origin/release/<version>`.
  2. Repair the failure ([Checks of a branch](#checks-of-a-branch) has the repairs). Do steps 8.2 to
     8.7 again. The release PR takes the new commit. Continue at step 9.
- **The repair needs another file.**
  1. **Agent:** stop. Tell the developer the failure and the repair.
  2. **Developer:** approve the repair PR in the session.
  3. **Agent:** close each open PR of the release and delete its branch, as in step 3 of
     [A release that is open](#a-release-that-is-open).
  4. **Agent:** make the repair PR to `main` with
     [the steps of a small change](#merge-a-small-change). It changes or adds a fragment when
     [`changelog.d/README.md`](../changelog.d/README.md#which-change-has-a-fragment) asks for one.
     Steps 2 to 6 apply to it. Step 1 does not stop it: it is the repair of the open release.
  5. **Agent:** after its merge, start again at step 7. If the version differs, ask again.

### A release that is open

A release is open from the merge of a fragment into `main` until its tag exists. The same steps
apply when the developer merged a PR with a fragment on GitHub, without a session.

A session finds the state with three facts:

| Fact | Command |
| --- | --- |
| A fragment on `main` | `git fetch origin main`, then `git ls-tree --name-only origin/main changelog.d/`. Each file except `README.md` is a fragment. |
| An open release PR | `gh api 'repos/stackread/beancount-plugin/pulls?state=open&per_page=100' --jq '.[] \| select(.head.ref \| startswith("release/")) \| [.number, .head.ref, .title] \| @tsv'` |
| The tag of the version on `main` | `git show origin/main:plugin/.claude-plugin/plugin.json \| grep '"version"'`, then `git ls-remote --tags origin v<version>`. No output: the tag is missing. |

| State | Next step |
| --- | --- |
| No fragment, and the tag exists | No release is open. |
| No fragment, and the tag is missing | The release PR is merged, but `release.yml` did not finish. Tell the developer. Continue at step 12, with the merge commit of the release PR. |
| A fragment | Do the steps below. |

1. **Agent:** tell the developer the three facts and the version of
   `uv run --project plugin python tools/release.py --next-version`. Run it after
   `git checkout --detach origin/main`. Do not merge your own PR.
2. **Developer:** tell whether another session makes this release. If one does, the agent waits
   until that release has its tag. Otherwise, approve the release in this session, with the version.
3. **Agent:** if a release PR is open, close it:
   `gh api -X PATCH repos/stackread/beancount-plugin/pulls/<pr> -f state=closed`. Delete its branch:
   `git push origin --delete release/<version>`. Do the same for an open PR from
   `release-work/<version>` and for that branch.
4. **Agent:** finish the release from step 7. Then continue with your own PR at step 1.

### A security advisory

A confidential security fix comes from the private fork of a security advisory
([`AGENTS.md`](../AGENTS.md#security-findings)).

1. **Session of the fix:** write the fragment `changelog.d/<GHSA-id>.md`
   ([`changelog.d/README.md`](../changelog.d/README.md)). No CI runs in a private fork, so run
   `tools/check.sh` yourself.
2. **Developer:** merge the advisory on GitHub. An agent cannot do this. The developer can merge it
   at each time, also while a release is open.
3. **Developer:** tell a session to release the advisory. This session is the agent of the release.
4. **Agent:** run `git fetch origin main`, then
   `git ls-tree --name-only origin/main changelog.d/`. It must print the fragment. If it does not,
   add the fragment with a repair PR ([A release that fails](#a-release-that-fails)).
5. **Agent:** close each open PR of a release and delete its branch, as in step 3 of
   [A release that is open](#a-release-that-is-open). The new release takes all fragments.
6. **Agent:** run `git checkout --detach origin/main`. Then do step 3 of the release with the
   branch `main`. A push to `main` has no macOS job and no check of the page. For a failure, follow
   [A release that fails](#a-release-that-fails): a repair needs a repair PR.
7. **Agent:** do step 4 of the release. Ask the developer for the approval, with the version.
   **Developer:** answer in the session.
8. **Agent:** continue at step 7 of the release.
9. **Developer:** after the release, publish the advisory. Give the released version as the patched
   version.

## Architecture

The end user has two equal entry points: Claude in the chat and the app "Haushaltsbuch" in the browser
([`ui`](../ui/README.md)). Both call the same MCP tools of one `beancount-mcp` process
on the computer of the end user: Claude over stdio, the app over HTTP on `127.0.0.1`. The tool `open_ui` opens the app.
The plugin brings the commands, the skills, the app and the MCP server, and installs Beancount as a Python package.
`bean-check` checks each write of a `.beancount` file, and the tool `run_query` calculates with `bean-query`. The decisions are in
[spec #71](https://github.com/stackread/beancount-plugin/issues/71).
[ADR 0011](adr/0011-browser-ui-on-the-mcp-server.md) gives the reason for the one process and
the shared tools. The interfaces and the layers of the code are in
[Components and interfaces](#components-and-interfaces).

[![Architecture: the end user asks Claude or uses the app, and the commands and skills guide Claude. Claude and the app call the same MCP server on the computer. The server writes the book folder, Beancount reads and checks it, and each change is one commit in the git history](architecture-v4.png)](architecture-v4.png)

Each diagram has an HTML source and a PNG. The column "State" tells which spec
builds the part.

| Diagram | Shows | State |
| --- | --- | --- |
| [Architecture](architecture-v4.png) ([source](architecture.html)) | The parts of the plugin and the flow of a request. | Spec #71 |
| [Components and interfaces](architecture-interfaces.png) ([source](architecture-interfaces.html)) | The two entry points, the one process and the interfaces I1 to I4. | Spec #71. I3 (tasks for Claude): built for a message on a draft of a plan (spec #134). Planned: other kinds of tasks (spec #71, Q15) |
| [Sequence: open the page and read the book](sequence-open-and-read.png) ([source](sequence-open-and-read.html)) | `/beancount:report` calls `open_ui`, the browser gets a session cookie, the app reads with the MCP tools over HTTP. | Spec #71 |
| [Sequence: a change in the chat](sequence-change-in-chat.png) ([source](sequence-change-in-chat.html)) | Claude writes after a yes, the app polls `book_version` and loads its data again. | Spec #71 |
| [Sequence: write from the browser](sequence-write-from-browser.png) ([source](sequence-write-from-browser.html)) | A click writes one commit, and the toast offers the undo. | Spec #134, for the approval of a plan. Planned: the app writes entries and rules (spec #71, Q7) |
| [Sequence: an action that needs Claude](sequence-claude-task.png) ([source](sequence-claude-task.html)) | The app stores a task, and Claude runs it in the chat with the login of the end user. | Spec #134, for a draft of a plan. Planned: other kinds of tasks, for example a receipt (spec #71, Q15) |
| [Flow: plan](flow-plan.png) ([source](flow-plan.html)) | The way from a request to the tickets with the skills. | Specs #515, #598 and #680 |
| [Flow: build](flow-build.png) ([source](flow-build.html)) | The two ways to build the tickets: `/implement-spec` and Sandcastle. | Spec #515, ticket #591 |
| [Flow: finish](flow-finish.png) ([source](flow-finish.html)) | The way from the work branch to the merge into `main`, with the repairs and the release. | Spec #515, ticket #591 |
| [Sandcastle: the errors](sandcastle-errors.png) ([source](sandcastle-errors.html)) | What Sandcastle does after an error. | Spec #515 |
| [Sandcastle: the build loop](sandcastle-build-loop.png) ([source](sandcastle-build-loop.html)) | How the cloud session of a spec and the local session tell each other what happens. | Ticket #591. Not tested yet |
| [How the plugin works](../docs/images/user-how-it-works.png) ([source](user-how-it-works.html)) | For the end user: what is on the computer, and what goes to Anthropic. In [How it works](../docs/learn.md#what-the-plugin-does-for-you). | Spec #599 |
| [From a bank statement to the book](../docs/images/user-statement-to-book.png) ([source](user-statement-to-book.html)) | For the end user: the seven steps of an import. In [How it works](../docs/learn.md#you-see-it-before-its-saved). | Spec #599 |

The pictures of the flow and of Sandcastle are in [Development workflow](#development-workflow) and in
[Build a spec with Sandcastle](#build-a-spec-with-sandcastle). The two pictures for the end user are in the user docs.
The other diagrams follow here.

### Components and interfaces

The end user chats with Claude and clicks in the app. Claude and the app call the same MCP tools.

[![Components: the Claude desktop app over stdio and the app in the browser over HTTP call the same MCP tools of one process. Only the Claude desktop app holds the Claude login. The tools store the tasks for Claude and write the book through the ledger, with one commit for each change](architecture-interfaces.png)](architecture-interfaces.png)

The labels I1 to I4 of the picture are the interfaces of this table:

| Interface | Contract | Who calls it | Credentials |
| --- | --- | --- | --- |
| I1, MCP tools | The name, the arguments and the result of each tool of `beancount-mcp`. It is the one contract for both entry points. | The Claude desktop app over stdio. The app over HTTP on `127.0.0.1`, only the tools of `HTTP_TOOLS` in `server.py`. | stdio: none, because the process is a child process of the Claude desktop app. HTTP: a token for one use, then a session cookie and an XSRF value ([the order of the checks](#open-the-page-haushaltsbuch-from-a-clone)). |
| I2, Claude login | The connection of the Claude desktop app to the Anthropic API | Only the Claude desktop app | The Claude login of the end user. The plugin never sees it. |
| I3, tasks for Claude | Tools of I1 that store, list, start and complete a task. A task is a message of the end user on a draft of a plan. | The app stores and lists a task. Claude lists, starts and completes it, with the command `/beancount:inbox`. | The same as I1 |
| I4, book | Each write takes the write lock, runs `bean-check` and makes one commit. Each undo is a `revert`. | Only the MCP tools, through `ledger.py` | None: local files |

The code has these layers:

| Layer | Place | Rule |
| --- | --- | --- |
| Book | `plugin/mcp/beancount_mcp/ledger.py` | Each write follows the contract of I4. |
| Tools | `plugin/mcp/beancount_mcp/server.py` and the modules that it calls | A tool that the page calls returns a Pydantic model: the contract with the page. The result holds data of the book, not the form of a page. A new page adds a tool or a field and changes no existing field. |
| Entry points | stdio, and `plugin/mcp/beancount_mcp/webui.py` for HTTP | Both are in one process. HTTP gives only the tools of the allowlist `HTTP_TOOLS`. |
| Client | `ui/src/api/` | One function `callTool()`. A script writes the TypeScript types from the models of the tools. |
| Data layer | `ui/src/data/` | It gives each page the data, the states and the reload. |
| Pages | the other folders of `ui/src/` | A page calls only the data layer. It has no `fetch` and no tool name. |

[Data of the book](../ui/README.md#data-of-the-book) has the details of the last three layers.

### Sequence: open the page and read the book

The tool `open_ui` starts the HTTP endpoint on its first call. The server opens the browser with a token that works
one time, and changes the token into a session cookie. When the browser opens, the token is not in the chat.

[![Sequence: the end user types /beancount:report, and Claude calls open_ui over stdio. The MCP server opens the browser, and tells Claude that the page is open. The app sends the token over HTTP and gets a session cookie. It calls report_book over HTTP, the server reads the files of the book and sends the data, and the end user sees the page "Übersicht"](sequence-open-and-read.png)](sequence-open-and-read.png)

The picture leaves out these steps:

- The command first calls `book_status`. Without a book or with an empty book, it does not open the page.
- When the browser does not open, `opened` is false. Then Claude gives the end user a URL with a new token.
- With the cookie, the browser gets the files of the app. Then the app calls `book_version`, and after it the tools
  that the page needs. `report_book` is the most important tool of the page "Übersicht".

### Sequence: a change in the chat

Claude shows the change and waits for a yes. The app finds the change without a click.

[![Sequence: the end user asks Claude for a rule. Claude shows the rule and asks, and the end user says yes. Claude calls add_rule over stdio, and the MCP server writes the rule, checks the book and makes a commit. Each 5 seconds, the app calls book_version over HTTP. After a new version, it calls list_rules, and the end user sees the new rule on the page "Regeln"](sequence-change-in-chat.png)](sequence-change-in-chat.png)

- The server holds the write lock of the book during the three steps. When `bean-check` finds an error, the server
  gives back the old files and makes no commit.
- The app also calls `working_state_version` each 5 seconds. A hidden tab calls nothing
  ([Data of the book](../ui/README.md#data-of-the-book)).

### Sequence: write from the browser

The click on "Plan freigeben" is the yes of the end user: the page of the draft is the preview. The change is one commit,
so the toast offers the undo.

[![Sequence: the end user clicks "Plan freigeben". The app calls approve_plan 2 times over HTTP, and the MCP server checks the cookie, the XSRF value and the origin of each request. The server writes the plan, checks the book and makes a commit, and the end user sees the toast "Plan freigegeben". Optional: the end user clicks "Rückgängig machen", the app calls revert with the commit, and the server makes a new commit and checks the book](sequence-write-from-browser.png)](sequence-write-from-browser.png)

- The first call of `approve_plan` writes nothing and gives a `preview_id`. The second call writes with this
  `preview_id`. The server refuses it when the draft or the plan changed after the first call.
- [Open the page "Haushaltsbuch" from a clone](#open-the-page-haushaltsbuch-from-a-clone) has the checks of a request, and
  the steps for a new tool that writes.
- When the check after a revert finds an error, the server removes the new commit.
- The app has two more writes. `delete_plan_draft` and `request_claude_task` change the working state, not the entries of
  the book. So a deleted draft has no undo: the app asks the end user before the delete.

### Sequence: an action that needs Claude

The app has no model and no login of Claude. So it stores a task, and the end user starts Claude with the prepared
message.

[![Sequence: the end user writes a goal and clicks "Plan erstellen". The app calls request_claude_task over HTTP, and the MCP server stores a draft and a task in the folder .plugin. The app opens a new chat in the Claude desktop app, and the end user sends the prepared message. Claude calls list_claude_tasks, start_claude_task and get_plan_draft, answers with ask_plan_question or save_plan_proposal, and calls complete_claude_task. The app calls list_plan_drafts over HTTP, and the end user sees the question or the proposal](sequence-claude-task.png)](sequence-claude-task.png)

- The prepared message names the draft and the command `/beancount:inbox`
  ([`inbox.md`](../plugin/commands/inbox.md)).
- Claude calls the tools over stdio. For a proposal, it also calls the tools that calculate the plan.
- The app finds the answer with `working_state_version`. An answer of the end user to a question is a new task.
- While the task runs, the tools that change the files of the book refuse
  ([Working state of a book](#working-state-of-a-book)).

## Install for development

You want to run the plugin from your clone in Claude Code, to test a change before a release. The
install for end users is in
[Get started](../docs/quick-start/claude-desktop.md).

Before you start:

- [Claude Code](https://docs.claude.com/en/docs/claude-code) in a terminal or an IDE.
- uv. See [Install uv](../docs/quick-start/claude-desktop.md#install-uv) in "Get
  started". The plugin needs no git program: it keeps the history of a book with the package
  `dulwich`. You need git only to work on this repository.
- A clone of this repository.

Steps:

Type each command separately in Claude Code. Do not paste the commands together. Claude Code reads
a paste of many lines as one slash command, and the install fails.

1. Start Claude Code in the parent directory of the clone.
2. Add the clone as a marketplace:

   ```text
   /plugin marketplace add ./beancount-plugin
   ```

3. Install the plugin:

   ```text
   /plugin install beancount@beancount
   ```

4. Load the plugin into the session:

   ```text
   /reload-plugins
   ```

   The first start takes approximately 30 seconds. Claude Code asks you to approve the MCP
   server. Approve it. If the tools are not available after this, type `/reload-plugins` again.

5. Create a test book:

   ```text
   /beancount:onboarding
   ```

   Select „Eigene Umsatzlisten übernehmen“. Give a
   directory that is not the directory of your real book, for example `/tmp/testbook`.

To install the published version instead of the clone, use the full HTTPS URL in step 2:
`/plugin marketplace add https://github.com/stackread/beancount-plugin.git`. Do not use the short
form `stackread/beancount-plugin`. The short form can use SSH, and SSH needs a key.

If the server does not start:

1. Type `/mcp`. Claude Code shows the error from the server.
2. Make sure that uv is on the `PATH`. If you installed uv after you started Claude Code,
   restart Claude Code.
3. Make sure that the computer has a network connection for the first start.

## Start the server

`plugin/.mcp.json` starts the server with uv, so the end user installs uv first. Two limits prevent a start without this
step (research of 2026-12-12):

- A plugin cannot use the Node.js of the Claude desktop app. The app gives it only to desktop extensions.
- The entry of a server in `.mcp.json` cannot have a different command for each operating system.

Use these commands in the `plugin` directory.

To start the stdio server:

```bash
uv run beancount-mcp
```

To start the server with a test book:

```bash
BEANCOUNT_BOOK=/tmp/testbook uv run beancount-mcp
```

### Open the page "Haushaltsbuch" from a clone

The tool `open_ui` serves the built page of `ui` to the browser, from the same process
([ADR 0011](adr/0011-browser-ui-on-the-mcp-server.md)). The code is in
`plugin/mcp/beancount_mcp/webui.py`.

1. To see the page of `main`, build nothing: git holds the built page in
   `plugin/mcp/beancount_mcp/webui/`. To see a change of `ui/src/`, run `npm ci` and
   `npm run build:page` in `ui`. Commit the result only in a release
   ([The shipped page](../ui/README.md#the-shipped-page)).
2. Start an MCP client on the clone, for example Claude Code with `--plugin-dir`
   ([Install for development](#install-for-development)).
3. Ask the client to call `open_ui`. The browser opens the page.

`open_ui` uses the first directory that has an `index.html`: `plugin/mcp/beancount_mcp/webui/`
(the package data), then `ui/dist/` (the result of `npm run build`). After a new build,
load the page again. The process does not need a restart.

The shipped page holds each script as a gzip file
([The shipped page](../ui/README.md#the-shipped-page)).

To get the address without a browser, set
[`BEANCOUNT_UI_NO_BROWSER`](../docs/reference/environment.md#beancount_ui_no_browser). The tests in
`tests/test_webui.py` do this.

A tool that the page calls must be in the list `HTTP_TOOLS` of `server.py`. Each tool in the list
returns a Pydantic model and needs an entry in `HTTP_TOOL_ARGUMENTS` of `tests/test_webui.py`.

`webui.py` protects each request in this order:

1. The header `Host` is the address of the endpoint. If not, the answer is 421.
2. The request has the session cookie `beancount_ui_<port>`. A URL with a token sets it.
3. A request that is not GET, HEAD or OPTIONS has the XSRF value in the header `X-XSRF-Token`.
   So each tool call needs it: a tool call is a POST. The URL with a token sets the value as the
   cookie `beancount_ui_xsrf_<port>`. This cookie is not `HttpOnly`: `callTool()` of
   `ui/src/api/client.ts` reads it and sends the header. The endpoint compares the header
   with its own value, not with the cookie.
4. The MCP SDK checks `Host` and `Origin` of each request to `/mcp`.

A request that fails check 2 or 3 gets 403. The page shows this as the error kind `refused`.

Each response of the endpoint has the headers of `SECURITY_HEADERS` in `webui.py`, also a
refusal (ticket #433). The middleware `_Gate` adds them in one place:

- `Content-Security-Policy` with `frame-ancestors 'none'` and `X-Frame-Options: DENY` stop a
  different site from showing the page in a frame.
- The policy allows scripts only from the address of the endpoint, and tool calls only to that
  address. It allows
  inline styles, because EUI and Emotion add style elements. It allows `data:` images for the
  styles of EUI.
- `X-Content-Type-Options: nosniff` stops the browser from guessing the type of a file.

If the page loads a script, style, image, font or connection from a new source, add the source to
`CONTENT_SECURITY_POLICY` in `webui.py`. Then check the page:

1. Open the page in Chromium.
2. Read the console for a refusal of the policy.

Most tools of the list read only. To add a tool that writes:

1. Add the tool to `HTTP_TOOLS` and to `HTTP_WRITE_TOOLS` of `server.py`, and its name to
   `HTTP_WRITE_TOOLS` of `tests/test_webui.py`. The test
   `test_each_http_tool_reads_only_or_is_a_known_write_tool` fails without the two entries.
2. A tool that changes the book follows the contract of the interface I4
   ([Components and interfaces](#components-and-interfaces)). The page shows a preview or asks for a
   confirmation before the call (CR-11), and the result has the commit for the undo (FL-1). A tool
   with the annotation `destructive` (`approve_plan`, `revert`, `delete_plan_draft`) also goes into
   `HTTP_DESTRUCTIVE_TOOLS` of `tests/test_webui.py`. Give it to the page only with a confirmation
   or an undo in the page.
3. A tool that changes the files of the book gets the mark `@_book_write(problem=...)`, as
   `_page_revert` does. A tool that changes no file of the book goes into `ALLOWED_DURING_TASK`.
   The rule is in [Working state of a book](#working-state-of-a-book).
4. A tool that refuses a call changes nothing. It returns one message without a stack trace, in the
   language of its other messages ([Error messages](language-standard/messages.md)).
5. Add a test that proves: without the XSRF value, the server refuses the call and nothing
   changes. The model is `test_a_write_without_the_xsrf_value_is_refused_and_stores_no_task`.
6. In the page, add a method to `DataSource` and call it with `useBookWrite()`
   ([Data of the book](../ui/README.md#data-of-the-book)).

The page can need less than the tool of the chat. Then give the page a narrower function with
the same name. Example: `_page_revert` of `server.py` has the name `revert`. It reverts only the
commit of an approval and the commit of the revert of an approval (ticket #435).

The first tool that writes is `request_claude_task`. It changes the working state (`.plugin/`),
not the entries of the book. One exception: a book without the ignore rule for `.plugin/` gets one commit that adds the rule to `.gitignore`. A new
book has the rule from `init`.

## Tests

Use this command in the root directory of the repository:

```bash
uv run --project plugin --group test pytest tests --ignore=tests/docs_site
```

The command leaves out the tests in `tests/docs_site/`, because they need the built docs site. The
section [Docs site](#docs-site) has the commands for them.

This call runs pytest on one process, so `-s` and `--pdb` work. The repository has no pytest
config. To run pytest on more processes, as `tools/check.sh` does, add `-n auto` (pytest-xdist
of the group `test`):

```bash
uv run --project plugin --group test pytest tests --ignore=tests/docs_site -n auto
```

To run all checks (tests, UI standards checker, build and tests of `ui`, build of the
docs site, checks of a branch), use:

```bash
tools/check.sh
```

`tools/check.sh` runs two parts at the same time: `python` and `ui`. The part `python` has
pytest, the docs site, the size of the plugin and the two
[checks of a branch](#checks-of-a-branch). The part `ui`
has the build, the size of the page and the tests of `ui`, and the steps of the flags `--page`
and `--page-run`. In the part `ui`, the tests run at the same time as the build and the size of
the page. The logs come after both parts end. The summary
gives the seconds of each step, then the two sizes of the [size limits](#size-limits). Each test
suite prints its 10 slowest tests, so that you can see a new slow test. Flags:

- `--part python` or `--part ui` runs only one part.
- `--serial` runs the parts and the steps one after the other, with direct output. Use it for
  debugging.
- `--page-run` also opens each page of a fresh build of the page in the part `ui` (see below).
- `--base <ref>` sets the base of the [checks of a branch](#checks-of-a-branch). The default is
  `origin/main`.

The part `ui` runs `npm ci` in `ui` when `node_modules` is missing or does not match
`package-lock.json`, and prints the reason. After each `npm ci`, it writes the SHA-256 of
`package-lock.json` into `ui/node_modules/.check-lock-sha256`. It compares this hash, not
the file times. After an `npm ci` by hand, the next `tools/check.sh` runs `npm ci` once more.
When both parts run at the same time, this install runs before the parts start, with direct output.
The part `python` does the same in `docs-site`, with `npm ci --ignore-scripts`, in its step "Docs
site".

`tools/check.sh --help` lists the steps and all flags.

Only these events start the workflow `tests` of GitHub Actions:

- A pull request with the target `main`.
- A push to `main`.
- A run that the developer or an agent starts by hand, on each branch.

A pull request into another branch and a push to another branch start no run, because the pull request
to `main` repeats the check. Run `tools/check.sh` yourself before you merge such a pull request. A failure
that only the CI shows appears first in the pull request to `main`. To see it earlier, start a run by hand.

GitHub starts no run when an open pull request gets the new target `main`. Push to its branch, or start a run by hand.

Each run has two jobs at the same time: `python` (`tools/check.sh --part python`) and `ui`
(`tools/check.sh --part ui`). A new run of the same pull request cancels the older run. A new run
by hand cancels the older run by hand on the same branch. No run on `main` is cancelled.
The CI has no filter for paths: each run does the full check.

Both jobs run on Ubuntu for each run. They also run on macOS in two cases only
([ADR 0512](adr/0512-ci-macos-only-for-a-release.md)):

- A pull request whose head branch starts with `release/`.
- A run that the developer or an agent starts by hand.

Only `python (ubuntu-latest)` and `ui (ubuntu-latest)` are required status checks of `main`.
`tests/test_ci_matrix.py` checks the expression of the matrix in both jobs.

To verify a repair of a macOS failure on a branch, start a run by hand. It has the
macOS jobs. The commands are in [Make a release](#before-the-merge), steps 3.1 to 3.3.

These options make the tests faster. Do not use them, because they make a test weaker or break it:

- `defaultHidden: true` of Testing Library: the queries then also find elements that are hidden from a screen reader.
- `pointerEventsCheck: Never` of user-event: a click then also works on an element that takes no click.
- `--pool=threads --no-isolate` of Vitest: 45 of 82 test files failed with these options.
- A fake in place of `bean-check` in pytest: the tests must use the real write path of the book.

A test that commits with the git program must turn off the automatic maintenance of git:
`git -c maintenance.auto=false -c gc.auto=0 …`. After a commit, git can start the maintenance in
the background. The maintenance writes lock files in `.git/` for a short time. A test that copies
or deletes the directory at that time fails at random. git 2.56 on macOS wrote
`.git/objects/maintenance.lock` during a copy (`tests/test_git_history.py`, helper `run_git`).

`tools/check.sh --look <url>` also renders a page and looks for defects with `tools/ui_look.mjs`.
The script needs Playwright and its Chromium. Playwright is a dev dependency of `ui`, with
an exact version. To run the look step:

1. Install Playwright and Chromium in `ui`. Do this once on each computer, and again after
   a change of the version of Playwright:

   ```bash
   npm ci
   npx playwright install chromium
   ```

2. Start the page with `npm run dev` in `ui`.
3. Run the check with the URL of the page, for example:

   ```bash
   tools/check.sh --look "http://localhost:5173/"
   ```

4. Open the screenshot. `tools/check.sh` prints its path.

GitHub Actions does not run the look step,
because it needs a running page.

`tests/test_ui_look.py` uses the same Chromium. When the Playwright of `ui` cannot start
its Chromium, pytest skips these tests and gives the error of the start. A cloud session of Claude
Code sets `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`. When this folder has no Chromium build of
the Playwright of `ui`, the tests skip. Step 1 installs that build and its headless shell
into `/opt/pw-browsers`.

`tools/check.sh --page` also checks that the shipped page in `plugin/mcp/beancount_mcp/webui/` is
the build of its sources in `ui/`: the hash of the sources, then a comparison with a fresh
build. Only the release builds and commits the page. So
GitHub Actions uses `--page` only for a pull request from `release/*`. The rules and the
repair are in [`ui/README.md`](../ui/README.md#the-shipped-page).
`tests/test_shipped_page.py` checks the directory that git holds: its files are package data, and
`open_ui` serves them.

`tools/check.sh --page-run` also opens each page of a fresh build of the page in Chromium
(`tools/check_page_run.mjs`, ticket #490). On each page it also opens the states that only a click
shows, for example a popover and a flyout (ticket #492). No other check opens the built page in a
browser. Use the flag after each change of the build of the page. Examples: a change of
`vite.config.ts`, a change of a dependency of `ui`, a new EUI component or a new icon
([The icons of the page](../ui/README.md#the-icons-of-the-page)).

```bash
tools/check.sh --part ui --page-run
```

- The comment block at the top of `tools/check_page_run.mjs` is the home of the details: each
  case that fails, and what the step needs.
- Install Playwright and its Chromium first: step 1 of the look step above.
- To open the pages of a build that exists, give its folder:
  `node tools/check_page_run.mjs <folder>`.
- GitHub Actions uses `--page-run` only for a pull request from `release/*`, together with
  `--page`. Only in this case, the job `ui` installs uv and Chromium.

`tests/test_check_page_run.py` runs the script on made-up page builds. Without uv or the Chromium
of the Playwright of `ui`, pytest skips the tests that open a page.

Two checks keep the layers of the browser page apart
([Components and interfaces](#components-and-interfaces)):

- `tools/gen_ui_types.py --check` fails when `ui/src/api/types.gen.ts` is older than the
  schemas of the tools of `HTTP_TOOLS`. `tests/test_gen_ui_types.py` runs it in the pytest step of
  `tools/check.sh`. After a change of such a tool, write the file again:
  `uv run --project plugin python tools/gen_ui_types.py`.
- `ui/src/layers.test.ts` fails when a file of `ui/src/` outside `src/api/` calls
  `fetch(`, or a file outside `src/api/` and `src/data/` calls `callTool(`. `npm test` in
  `ui` runs it. The layers are in
  [`ui/README.md`](../ui/README.md#data-of-the-book). The test also fails when a
  module of the page build imports the demo data
  ([The shipped page](../ui/README.md#the-shipped-page)).

`npm test` in `ui` must print no warning "not wrapped in act(...)". The warning shows that
a state changed outside `act`, for example after the last step of the test. EUI changes its state
in timers and in `MutationObserver` callbacks, and `BookDataProvider` changes its state after each
answer of the source. Wait for this work in the test:

- End a test with an `await`: a `findBy*` query, `waitFor`, or an `await user.click(…)` of
  user-event, not a `fireEvent` call. These waits let React apply the open state updates without
  the warning.
- Wrap `element.focus()` in `act` when the element is in an `EuiToolTip`. The focus opens the
  tooltip.
- Use `await act(async () => …)` for a change of the hash or a step of fake timers.
- Unmount with `cleanup()` before an `afterEach` dispatches an event, for example
  `setTabVisible(true)`.
- Wait until the page asks for the data before a test of a skeleton. `reportSource('pending')`
  counts the calls of `reportBook`.

Do not mock or filter `console.error` to hide the warning.

`tests/test_docs.py` checks the documentation:

Coverage, both ways:

- Each file in `plugin/commands/` has a page in `docs/reference/commands/`. The page starts with
  `# /beancount:<name>`.
- Each MCP tool in `plugin/mcp/beancount_mcp/server.py` has an entry in
  `docs/reference/mcp-tools.md`.
- Each `BEANCOUNT_*` variable that the code reads or sets has an entry in
  `docs/reference/environment.md`. Write each name as one string literal in the code.
- Each page names a command that exists. Each entry names a tool or a variable of the code.
- Each dependency of `plugin/pyproject.toml` has a row in `THIRD_PARTY_LICENSES.md`, and each row
  names a dependency. The licence of each row agrees with the installed metadata.

Links:

- Each relative link and each anchor in `README.md`, `THIRD_PARTY_LICENSES.md`, `CONTRIBUTING.md`,
  `SECURITY.md`, `CODE_OF_CONDUCT.md`, `AGENTS.md`, `docs/**/*.md`, `dev/README.md`,
  `dev/diagram-style.md`, the core and the module `docs.md` of the language standard and the three
  own skills in `.claude/skills/` resolves.
- No relative link in `docs/` leaves `docs/`. The docs site publishes only `docs/`. The rule is in
  [`write-user-docs`](../.claude/skills/write-user-docs/SKILL.md#links-and-addresses).
- The check ignores links in code blocks and code spans. These links are examples.

Community files:

- `CONTRIBUTING.md`, `SECURITY.md` and `CODE_OF_CONDUCT.md` contain no e-mail address.

`tests/test_issue_forms.py` checks the issue forms in `.github/ISSUE_TEMPLATE/`:

- Each file is valid YAML.
- `bug.yml` sets only the label `bug`. `feature.yml` sets only the label `enhancement`. No form
  sets `spec`, `ticket` or `ready-for-agent`.
- The first element of each form is the notice that the repository is public.
- `config.yml` turns off blank issues and links to the private security report.

`tests/test_workflows.py` checks the CI workflows in `.github/workflows/`:

- In a job without a `git push` step, each `actions/checkout` step sets
  `persist-credentials: false`. So the checkout does not keep the GitHub token in `.git/config`.
- A job with a `git push` step can keep the token. Its checkout step must set
  `persist-credentials: true`. Today this is the job `release` of `release.yml`. It pushes the
  tag of a release.
- The job `python` of `tests.yml` fetches the base before it runs `tools/check.sh`, and passes
  the base with `--base` ([Checks of a branch](#checks-of-a-branch)). No `run` of the job holds
  a `${{ }}` expression.
- The triggers of `tests.yml` and `pages.yml` start a run only for what goes to `main`, and
  `tests.yml` also has the start by hand.
- The jobs of `pages.yml` have the triggers and the rights of the section
  [Deployment and rollback of the docs site](#deployment-and-rollback-of-the-docs-site).

`tests/test_issue_forms.py` and `tests/test_workflows.py` need PyYAML from the dependency group
`yaml`. `tools/check.sh` runs them in the step "Tests". Without this group, pytest skips them.

`tests/test_design_docs.py` checks the relative links of the standards, the catalogs, the ADRs,
`AGENTS.md` and `CLAUDE.md`, without anchors.

`tests/test_adr_references.py` fails when a tracked file names an ADR that is not in `dev/adr/`, or a part
of an ADR. Its docstring lists the files that it does not check.

`tests/test_no_workflow_package.py` fails for a leftover of the workflow package that this repository
used before spec #515. Its docstring lists the places that keep the old names.

`tests/test_removed_names.py` fails when `docs/`, `plugin/`, `README.md` or this file names a removed
target group or a removed part ([ADR 0595](adr/0595-only-private-persons-and-households.md)). Its constant
`REMOVED` holds the names.

`tests/test_repository_name.py` checks each file that git tracks for the three old names of the
repository and of the docs site. Its constant `OLD_NAMES` holds the old names. Its docstring
lists the three places that keep one.

`tools/generate_bank_austria_fixture.py` makes the Bank Austria fixture in
`tests/fixtures/bank_austria/` (`rows.jsonl` and `sample.xls`). It uses only synthetic data and a
fixed seed. Two runs give the same bytes. `--check` writes nothing. It exits 1 when a committed
file differs from the output. `tests/test_bank_austria_fixture.py` runs `--check`. After a change
of the script, write the files again and commit them:

```bash
uv run --project plugin --group test python tools/generate_bank_austria_fixture.py
```

The tests use only made-up and synthetic data. Never put real bank data in the repository.

### Checks of a branch

The part `python` of `tools/check.sh` has two steps that compare the branch with its base (spec
#513, decisions C2, C16 and C18). Both steps run
[`tools/check_branch.py`](../tools/check_branch.py). Its docstring is the home of each case.
`tests/test_check_branch.py` runs both steps on made-up git repositories.

- **Fragment of the branch** (`branch fragment` in the summary) checks the rule of
  [`changelog.d/README.md`](../changelog.d/README.md#which-change-has-a-fragment).
- **Content of a release PR** (`release PR` in the summary) checks that a release PR changes only
  what a release may change.

Each pull request to `main` gets exactly one of the two checks. From `release/*`, it is "Content of
a release PR". From each other branch, also `release-work/*`, it is "Fragment of the branch".

The base:

| Run | Base |
| --- | --- |
| The CI for a pull request | The base branch of the pull request: `main` |
| A run of the CI that is started by hand | `main` |
| Outside the CI | `origin/main`, or the ref of `--base`. For a ticket branch of a spec, name the spec branch: `tools/check.sh --base origin/<spec branch>`. |

Without the base, a step fails in the CI and passes outside the CI. A cloud session has a
shallow clone without the base. To run the steps there, fetch the base first:

```bash
git fetch --unshallow origin "+refs/heads/main:refs/remotes/origin/main"
```

The repair of each failure of the step "Fragment of the branch":

| Message | Repair |
| --- | --- |
| "The branch changes what the plugin ships", and `changelog.d/` holds no fragment | Add the fragment `changelog.d/<n>.md`. For a ticket of a spec, the session of the spec adds it to the spec branch: tell that session. |
| "The branch adds a fragment (…) and changes no file in plugin/ and no file in ui/" | Delete the fragment. Only a pull request to `main` fails. Each other run prints a note, because a spec branch has its fragment before its first change of such a file. |
| "The pull request from release-work/… has the target main" | Close the pull request. Open it into `release/<version>` ([Make a release](#after-the-merge), step 8.6). |
| "The branch changes the shipped page" | Restore each named file that the base has: `git checkout <base> -- <file>`. Delete each named file that the base does not have. Only a release commits the shipped page. |
| "`tools/release.py --next-version` stops" | Repair what the message of the tool names, for example the line `Impact:` of a fragment. |
| "the check cannot find the base", in the CI | Read the log of the step "Fetch the base of the branch" of the job `python`. When the fetch failed for a temporary cause, run the job again. |

The repair of each failure of the step "Content of a release PR":

| Message | Repair |
| --- | --- |
| A version file "differs from the base in more than the value of the version", or the two versions differ | Restore both version files, `docs/changelog.md` and `changelog.d/` together from `main`. Then run the release command again. |
| "the version … is not higher than the version … of the base" | Run the release command. It raises the version. |
| A version file or `docs/changelog.md` "is missing in the base or in the release PR", or "the version line is missing" | Restore both version files, `docs/changelog.md` and `changelog.d/` together from `main`. Then run the release command again. |
| A file of `changelog.d/` "is new or changed", or `changelog.d/README.md` changed | Restore a changed file from `main`. Delete a file that `main` does not have. A release only deletes fragments. |
| `docs/changelog.md`: "a line of the base is gone or changed", "a new line is outside the section", "the heading "## Unreleased" is missing", "the section … is not directly under "## Unreleased"", or "the file has no new line" | Restore both version files, `docs/changelog.md` and `changelog.d/` together from `main`. Then run the release command again. |
| A version file or `docs/changelog.md`: "the file mode changed" | Set the mode of `main` again: `git update-index --chmod=-x <file>`. |
| "a release does not change this file" | Take the change out of the release PR. A change of another file needs its own PR ([Make a release](#make-a-release)). |
| "the check cannot find the base" | The same repair as for the step "Fragment of the branch". |

### Size limits

The marketplace copies the folder `plugin/` to the computer of the end user
([ADR 0455](adr/0455-ui-source-outside-the-plugin.md)). Two limits keep it small (spec #455).
`tools/check.sh` checks both in each run, without a flag. 1 MB is 1,000,000 bytes.

| Limit | What the step measures | Part and step of `tools/check.sh` |
| --- | --- | --- |
| 1.0 MB | All files of a fresh build of the page (`vite build --mode page` into a temporary folder), and 65 bytes for `sources.sha256`. The step does not measure `plugin/mcp/beancount_mcp/webui/`: only the release commits it. | `ui`, "page size" |
| 1.5 MB | The files of `plugin/` that git tracks (`git ls-files plugin`), without `plugin/mcp/beancount_mcp/webui/`, with their size in the working tree. | `python`, "plugin size" |

- The script is `tools/check_size.mjs`. Its constant `LIMITS` is the home of the two numbers. Its
  comment block has the usage.
- On a pass, the summary of `tools/check.sh` has one line for each limit: the size, the limit and
  the percentage. Read the lines after a change that adds a dependency or a file to `plugin/`.
- On a failure, the message tells the size, the limit and the 5 largest files. For the page, it
  also tells the 5 largest packages of the bundle, with the bytes of their code before the
  minifier and gzip (`ui/scripts/pagePackages.mjs`).
- The steps write nothing into `webui/`. The steps of `--page` and `--page-run` use the build of
  the step "page size", so one run builds the page one time (`tools/page_build.mjs`).
- `tests/test_check_size.py` runs the script on made-up page builds and made-up repositories.

When a step fails, make the page or the plugin smaller:

1. Read the largest files and the largest packages in the message.
2. Remove the cause. Examples: a new dependency of `ui`, a part of a package that no page uses
   ([Parts that the page build leaves out](../ui/README.md#parts-that-the-page-build-leaves-out)),
   a data file in `plugin/` that belongs into `tests/` or `dev/`.
3. Run `tools/check.sh` again.

Only a spec raises a limit:

1. The spec writes the new number and the reason into its section "Decisions".
2. A ticket of the spec changes the number in these three places, and in no other place:
   - `LIMITS` of `tools/check_size.mjs`,
   - the table of this section,
   - the numbers of the tests in `tests/test_check_size.py`.

Do not raise a limit in a ticket, the fix of a finding or a release to make the check pass.

## Docs site

The end-user docs in `docs/` are a website on GitHub Pages:
<https://stackread.github.io/beancount-plugin/>. Docusaurus builds the site with the theme of Elastic
UI (EUI). The reason: the docs look like the app, and this repository has only one design system.

The site is an npm project of its own in `docs-site/`. Users do not get it. It has EUI 123, because
the theme needs this version. `ui/` has EUI 124. So each project has its own packages.

Install its packages once, and again after each change of `docs-site/package-lock.json`:

```bash
npm --prefix docs-site ci --ignore-scripts
```

To preview the site, use this command:

```bash
npm --prefix docs-site start
```

Then open <http://localhost:3000/beancount-plugin/>. The preview updates when you save a page.

The search does not work in the preview: only the build makes its index. To try the search, build
the site and open the build:

```bash
npm --prefix docs-site run build
```

```bash
npm --prefix docs-site run serve
```

The description of a page for search engines comes from its first paragraph
([rule](../.claude/skills/write-user-docs/SKILL.md#links-and-addresses)).

| File | Content |
| --- | --- |
| `docs-site/docusaurus.config.js` | The configuration. It reads the pages of `docs/` without `docs/agents/`. |
| `docs-site/navigation.json` | The navigation. Add each new page of `docs/` here. |
| `docs-site/addresses.txt` | The list of the [published addresses](#keep-the-old-addresses). A command writes it. |
| `docs-site/redirects.json` | The [redirects](#keep-the-old-addresses): old address, new address. |
| `docs-site/src/`, `docs-site/plugins/` | The corrections of the theme and of Docusaurus. The comment of each one gives its reason and the condition to remove it. |
| `docs-site/plugins/siteLicenses.js` | The build of `LICENSES.txt`, the file with the licence notices. The footer links to it. |

The anchors of the site are the anchors of GitHub. A link with an anchor works on GitHub and on the
site.

`tools/check.sh`, step "Docs site", checks the site:

1. It installs the packages, only when it is necessary ([Tests](#tests)).
2. It builds the site into `docs-site/build/`. Git ignores this folder. A broken link or a broken
   anchor fails the build.
3. It runs `tests/docs_site/` on the built site: the addresses, the
   [old addresses](#keep-the-old-addresses), the anchors of GitHub, the navigation, the links "Edit this page", the search, the descriptions, the licence notices, the
   tables and the text without JavaScript. Small builds check that a broken link fails.

`LICENSES.txt` lists the packages whose code is in the scripts and styles of the site. The preview does
not have the file. When you add or update a package:

- When the build fails because a package has no licence notice, copy the notice of its project
  into `docs-site/plugins/notices/<name>-<version>.txt`. Write `__` for a `/` in the name. Name the
  source in `THIRD_PARTY_LICENSES.md`.
- When the build fails because a package names no licence, follow the message.
- When a package contains a copy of a different project without its notice, add the project to
  `COPIED_INTO` in `siteLicenses.js`. Copy its notice into `docs-site/plugins/notices/<name>.txt`,
  with the name of `COPIED_INTO`. Name the source in `THIRD_PARTY_LICENSES.md`.
- When the test of the third-party list fails, its message gives the row to add or to remove.

To run only these tests, build the site first:

```bash
npm --prefix docs-site run build
```

```bash
uv run --project plugin --group test pytest tests/docs_site
```

### Keep the old addresses

An end user can have a link or a bookmark to each page and each heading of the site. Each of these
addresses must work after a page or a heading moves (spec #598).

`docs-site/addresses.txt` is the list of these addresses. Each line is a page, for example `/learn/`, or
an anchor of a page, for example `/learn/#the-book`. The list only grows.
`tests/docs_site/test_site_addresses.py` fails in each of these cases:

- A page of the list is gone, and it has no redirect.
- An anchor of the list is gone, and it has no alias.
- The site has a page or an anchor that is not in the list. The anchors of the changelog do not
  count, because each release adds some.

The message of the test gives the repair.

**When you add a page or a heading**, build the site. Then write the list again:

```bash
npm --prefix docs-site run build
```

```bash
uv run --project plugin python tools/docs_addresses.py
```

The command keeps each old address. It changes no file when an old address does not work.

**When you change a heading**, add an alias on a line of its own before the heading. The alias is an
empty HTML anchor with the old anchor as its `id`:

```markdown
<a id="old-heading"></a>

## New heading
```

- For the title of a page, add the alias below the title. An alias above it breaks the title in the
  navigation.
- When you move a section to a different page, add the alias to the old page, before the text that
  links to the new place.

**When you move or remove a page:**

1. Add the redirect to `docs-site/redirects.json`. Write both addresses as in the list. The new address
   has no anchor:

   ```json
   {
     "/guides/old-page/": "/guides/new-page/"
   }
   ```

2. The redirect keeps the anchor of the old link. So add an alias to the new page for each anchor of
   the old page that the new page does not have.
3. When a redirect goes to a page that you move, change its new address too. A redirect to a redirect
   fails the build.

The package `@docusaurus/plugin-client-redirects` writes the page of each redirect. A redirect works only
on the site and not in the preview. A reader with an old link to a file on GitHub sees "not found". So keep
the path of a file where it is possible. An alias works on the site and on GitHub.

### Change the packages of the docs site

1. Change `docs-site/package.json`. Give each package an exact version. Update the lock file with this
   command:

   ```bash
   npm --prefix docs-site install --package-lock-only --ignore-scripts
   ```

2. Run `npm audit` again after each change of the packages:

   ```bash
   npm --prefix docs-site audit
   ```

3. Show the developer each new advisory with the level high or critical. Say if it concerns the
   published pages, the build or only the preview. The developer decides on each one.

With each update of EUI in `ui/`, look for a new version of the theme too. After an update of the
theme, remove each correction that is no longer necessary.

### Deployment and rollback of the docs site

The workflow `.github/workflows/pages.yml` builds the site for each pull request to `main` and each push
to `main`. Only a push to `main` deploys it to GitHub Pages. The job that builds the site has no right
to write. It installs the npm packages from the lock file, without their install scripts. The Pages
source of the repository must be "GitHub Actions" (Settings, Pages).

A merge into `main` deploys the site at once, before the release. When the site fails after a merge:

1. Make a [small change](#merge-a-small-change) that reverts the merge. When the release already deleted
   the changelog fragment of the merge, keep it deleted.
2. When the revert changes a file in `plugin/` or `ui/`, give the change its own fragment with the level
   patch.
3. Merge the change after the approval of the developer. The merge deploys the site from before. Then
   make the release, when the change has a fragment.

### Rules of this repository for `docs/`

The rules are in the skill [`write-user-docs`](../.claude/skills/write-user-docs/SKILL.md).

## Testbuch

The Testbuch is a book with the test data of a made-up household in Austria
([ADR 0054](adr/0054-synthetic-testbuch.md)). The plugin serves only private persons and households
([ADR 0595](adr/0595-only-private-persons-and-households.md)), so there is one Testbuch.
It is package data of the MCP server in `plugin/mcp/beancount_mcp/demo/`, with the file layout of a new book (`main.beancount`,
`accounts.beancount`, `transactions.beancount`, `prices.beancount`, `rules.beancount`). The
generator `tools/generate_demo_book.py` makes it with the seed 54. The tool `create_demo_book`
copies it to `~/.beancount/testbuch` by default.

To make the Testbuch again after a change of the generator, use this command in the root
directory of the repository:

```bash
uv run --project plugin python tools/generate_demo_book.py
```

Commit the generator and the new files together. Do not edit the generated files.

Rules:

- The Testbuch goes into its own directory, never into the book of the end user. The docstring of
  `plugin/mcp/beancount_mcp/demo_books.py` has the reasons.
- No function deletes a Testbuch. `create_demo_book` removes only the files of its own call, when this call fails.
- The tests use the Testbuch. Do not make a second set of test books.
- One fixture book stays beside the Testbuch: `tests/fixtures/book_private/`. It is a book with
  metadata, notes and documents, which the Testbuch does not have. The tests of the book
  information (`tests/test_book_info.py`) and of the report book (`tests/test_report_book.py`)
  use it. Its data is made up. It is not a Testbuch.
- `tests/test_demo_books.py` checks the Testbuch in `demo/`: `bean-check` passes, the period is
  Jänner 2025 to November 2026, the account names are German, the package data of
  `plugin/pyproject.toml` includes the files, no payee and no narration names a month or a year (see below).
  It also checks that the output of the generator is equal to the committed files.
- A Testbuch has only fictional names. Never put real book data in a Testbuch.
- A payee or a narration of a Testbuch names no month, no quarter and no year. An invoice number
  is a running number without a year. `create_demo_book` shifts the dates by whole months, so the
  text would name another month or year (Q40, Q41).

To read a Testbuch in the page "Haushaltsbuch", set `BEANCOUNT_BOOK` to the absolute path of
`plugin/mcp/beancount_mcp/demo` ([Start the server](#start-the-server)). Then
follow the steps in [Open the page "Haushaltsbuch" from a clone](#open-the-page-haushaltsbuch-from-a-clone):
the client calls `open_ui`.

## Pictures of the app

`tools/app_pictures.mjs` makes the pictures of the app "Haushaltsbuch" for the docs. It builds the
page into a temporary folder and serves it with a temporary home folder and a new Testbuch. It
writes PNG files with 2 pixels for each px into `docs/images/`. A normal session or a session of
`/implement-spec` runs it, not Sandcastle.

1. Install Playwright and its Chromium in `ui`: step 1 of the look step in [Tests](#tests). Install
   the font Inter on the computer.
2. Make the pictures:

   ```bash
   node tools/app_pictures.mjs
   ```

3. Look at each new picture. It must show no path, no name of a person and no real data.
4. The developer looks at each picture before the commit.

The picture for the social preview of the repository on GitHub is `dev/social-preview.png`, made from
`docs/images/app-yearly-report.png`. No page shows it. An owner uploads it in the settings of the repository (#632).

- To add a picture, add one entry to the list `PICTURES` in the script: the name, the address of the
  page, the size of the window, and optional steps and crop. To make only one picture, give its name.
- The Testbuch has no rules and no draft of a plan. When a picture needs them, add the field `rules`
  or the field `draft` (the name of the draft) to its entry. This picture then has its own Testbuch.
- To try a picture, write it into another folder with `--out <folder>`.
- The script stops when `ui/src/data/local.json` exists (the export of a local book). It also stops when
  a page shows a path or a name of this computer.
- The dates are fixed: the Testbuch ends on 30 November 2026, and the browser has this date. So a new run
  changes a picture only when the app or the Testbuch changes. The fonts of another computer can also
  change it.
- The comment block at the top of the script is the home of the details, for example the values that
  still move.

`tests/test_app_pictures.py` runs a copy of the script on made-up page builds. Without uv or the
Chromium of the Playwright of `ui`, pytest skips the tests that make a picture.

## Files of a book

A new book has the files `main.beancount`, `accounts.beancount`, `transactions.beancount`,
`prices.beancount` and `rules.beancount` (`Ledger.init`). `main.beancount` includes the other
files. The plugin adds these files later:

| File | Content | Written by | Module |
| --- | --- | --- | --- |
| `plan.beancount` | The approved plan: one `custom "plan-goal"` entry and one `custom "plan"` entry for each account and month | The first approval of a draft (`approve_plan`), with the `include` in `main.beancount`, in one commit | `Ledger.edit_plan` in `plugin/mcp/beancount_mcp/ledger.py`, `plugin/mcp/beancount_mcp/approval.py` |

`tools/export_report_ui.py` reads the budget of the report from the `custom "plan"` entries of
all files of the book. [ADR 0183](adr/0183-approved-plan-in-the-book.md) has the reason for this place.

## Working state of a book

The working state of a book is the folder `.plugin/` in the book folder. It holds files of the
plugin that are not data of the book. The `.gitignore` of the book names `.plugin/`, so the
history of the book does not save it. The reason is in
[ADR 0183](adr/0183-approved-plan-in-the-book.md).

| Path in the book folder | Content | Module | Contract |
| --- | --- | --- | --- |
| `.plugin/plans/<id>.json` | One draft of a plan: the chat and the proposal | `plugin/mcp/beancount_mcp/plans.py` | The Pydantic model `PlanDraft` |
| `.plugin/tasks/<id>.json` | One task for Claude: a message of the end user on a draft | `plugin/mcp/beancount_mcp/tasks.py` | The Pydantic model `ClaudeTask` |
| `.plugin/approved/<commit>.json` | The approved proposal of one approval | `plugin/mcp/beancount_mcp/approval.py` | The Pydantic model `Proposal` of `plans.py` |

Rules for a new kind of file:

- Put it into a folder of its own in `.plugin/`.
- Use a Pydantic model as the contract of the file.
- Call `Ledger.ignore_working_state()` before the first write. A book from before the ignore
  rule gets the rule in one commit of its own.
- Replace a file with `os.replace` of a temporary file whose name starts with a dot. The tool
  `working_state_version` then changes its value: it reads the inode, the time and the size of
  each file in `.plugin/`, and it skips each name that starts with a dot.

While a task for Claude runs, the tools that change the files of the book refuse (ticket #436).
`tasks.running_task` finds the running task: the state `rechnet`, a draft that exists, and a
start less than `RUN_LIMIT` (30 minutes) ago. The start is the time of the task file:
`start_task` writes the file one time, when the task goes to `rechnet`. Do not write the file of
a running task again, or the time limit starts again.

A new MCP tool that changes the files of the book gets the mark `@_book_write()` of `server.py`,
under `@mcp.tool`. When the messages of the tool are German, give the German problem line of the
tool: `@_book_write(problem=...)` (E-12). A write tool that changes no file of the book goes into
`ALLOWED_DURING_TASK` of `tests/test_no_writes_during_task.py`, with its reason. The test
`test_each_write_tool_that_changes_the_book_refuses_during_a_task` fails for a write tool that
has neither.

One tool writes the book during a task: `set_debt_data`. The skill `debt-plan` calls it in the
task of the answer "Werte speichern", after the end user confirmed its preview on the page
(`plugin/commands/inbox.md`). So its mark has the parameter `confirmed`
(`_debt_data_confirmed`, `debts.previewed_before`). During a task, the tool writes only when a
preview from before the task has the same account and values.

## Debt plan

The tool `plan_debt_payoff` calculates the goal "pay off debts by a date". The arithmetic is in
pure functions without access to the book (`plugin/mcp/beancount_mcp/debt_plan.py`). The page
[`debt-plan.md`](debt-plan.md) explains the usual month, the payment of a month, the order of
the debts, the rounding and the limits.

## Acceptance test

`tools/acceptance_bank_austria.py` imports real exports into a separate test book and compares
the result with your expected numbers. It does not change your book. Put the expected numbers in
a local file. `tools/acceptance_bank_austria.example.json` shows the format.

```bash
uv run --project plugin --group test python tools/acceptance_bank_austria.py \
  --expected tmp/acceptance.json --book-dir ~/beancount-acceptance-book ~/path/to/*.xls
```

Use a `--book-dir` that is not in a synchronized folder (Dropbox, iCloud, OneDrive). The test book
contains a copy of each export.

## Structure of the repository

```
.claude-plugin/marketplace.json   marketplace entry
AGENTS.md                         working rules for each agent (Claude, Codex, Cursor)
CLAUDE.md                         imports AGENTS.md for Claude
THIRD_PARTY_LICENSES.md           licences of the runtime packages and adapted texts
CONTRIBUTING.md                   how an outside developer proposes a change
SECURITY.md                       how to report a security weakness privately
CODE_OF_CONDUCT.md                code of conduct (Contributor Covenant 2.1)
plugin/.claude-plugin/plugin.json plugin manifest
plugin/.mcp.json                  starts the server with `uv run`
plugin/pyproject.toml             Python package (beancount-mcp)
plugin/mcp/beancount_mcp/         the MCP server
plugin/mcp/beancount_mcp/webui.py the HTTP entry point of the server for the page in the browser
plugin/mcp/beancount_mcp/webui/   the shipped page: the build of ui in git (ui/README.md, "The shipped page")
plugin/mcp/beancount_mcp/reportbook.py the book of the report: the tool report_book and tools/export_report_ui.py
plugin/mcp/beancount_mcp/demo/    the Testbuch (package data)
plugin/mcp/beancount_importers/   bank importers (Bank Austria), also as beangulp importers
plugin/commands/                  slash commands
plugin/skills/                    the skills beancount-accounting, beancount-voice and debt-plan
ui/                               the source of the page: the app "Haushaltsbuch", reusable EUI components and their
                                  catalog page (ui/README.md). It is outside plugin/, so an installation does not
                                  hold it (dev/adr/0455-ui-source-outside-the-plugin.md)
tests/                            tests and synthetic test data (tests/fixtures/)
tools/                            Testbuch generator, acceptance test for real exports,
                                  gen_ui_types.py (the TypeScript types of ui from the MCP tools),
                                  export_report_ui.py (a command that writes the result of reportbook.py as a
                                  local book for `npm run dev` of ui, see ui/README.md,
                                  "Show a local book"),
                                  UI standard checks, check.sh (all checks of the CI; --page checks the shipped
                                  page), check_page_build.mjs (compares the shipped page with a fresh build,
                                  for check.sh --page), check_page_run.mjs and page_run_server.py (open each
                                  page of a fresh build with a Testbuch, for check.sh --page-run),
                                  app_pictures.mjs (the pictures of the app for the docs, see "Pictures of the
                                  app"), page_server.mjs (starts page_run_server.py for these two scripts),
                                  chromium.mjs (starts the Chromium of the Playwright of ui for each script
                                  that opens a page),
                                  check_size.mjs (the size limits of the built page and of plugin/, see "Size
                                  limits"), page_build.mjs (the build of the page into a temporary folder, for
                                  check_size.mjs, check_page_build.mjs, check_page_run.mjs and app_pictures.mjs), vitest_slowest.mjs (the 10 slowest Vitest tests for check.sh),
                                  release.py (prepares a release and prints its notes, see "Make a release"),
                                  check_branch.py (the changelog fragment of a branch and the content of a
                                  release PR, for check.sh, see "Checks of a branch"),
                                  render_diagram.mjs (writes the PNG of a diagram) and check_diagrams.py (checks the
                                  size of a diagram and of its text), see "Diagrams",
                                  set_commit_author.sh (sets the commit author in a cloud session, see
                                  "Development workflow"),
                                  docs_addresses.py (writes the list of the published addresses of the docs
                                  site, see "Keep the old addresses")
docs-site/                        the docs site with Docusaurus (docs/ on GitHub Pages, see "Docs site")
docs/agents/                      settings of the skills in .claude/skills/ (not on the docs site)
.claude/skills/                   the skills of Matt Pocock, an unchanged copy (see "Set up"), and three own skills:
                                  write-user-docs (docs for end users, with the page templates),
                                  write-dev-docs (docs for developers) and
                                  review-spec (optional review of a spec before its tickets)
skills-lock.json                  source and commit of each copied skill
.sandcastle/                      Sandcastle: main.mts (the build), the prompts of the agents and CODING_STANDARDS.md
                                  (see "Build a spec with Sandcastle")
changelog.d/                      changelog fragments, one for each change of plugin/ or ui/, until the release (changelog.d/README.md)
.github/workflows/                CI for what goes to main: tests.yml (also by hand; jobs python and ui of tools/check.sh, python with the base of the branch, ui with --page and --page-run for a pull request from release/*), pages.yml (docs site), release.yml (tag and GitHub release of a release)
.github/ISSUE_TEMPLATE/           issue forms: bug.yml, feature.yml, config.yml
dev/                              documentation for developers
dev/README.md                     entry for developers (this file)
dev/design-standard.md            design standard (core rules), modules in dev/design-standard/
dev/language-standard.md          language standard for all text, modules in dev/language-standard/ (docs.md holds only
                                  old addresses and a licence notice)
dev/design/                       pattern catalog and research references for UI designs
dev/adr/                          architecture decision records
dev/debt-plan.md                  arithmetic of a debt plan and its limits
dev/diagram-style.md              style guide of all diagrams, for the plugin diagram-design (see "Diagrams")
dev/architecture.html             source of the architecture diagram (dev/architecture-v4.png)
dev/architecture-interfaces.html  source of the diagram of the components and interfaces (dev/architecture-interfaces.png)
dev/sequence-*.html               sources of the sequence diagrams, one for each use case (dev/sequence-*.png)
dev/user-*.html                   sources of the two pictures of "How it works" in the user docs (docs/images/user-*.png)
dev/flow-*.html                   sources of the three pictures of the way of a spec: plan, build, finish (dev/flow-*.png)
dev/sandcastle-*.html             sources of the two pictures of Sandcastle: errors, build loop (dev/sandcastle-*.png)
.claude/settings.json             permissions, and the SessionStart hook for the commit author in a cloud session
```
