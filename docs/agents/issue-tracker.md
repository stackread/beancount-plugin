# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels --jq '[.[] | {number, title, body, labels: [.labels[].name]}]'` with appropriate `--label` and `--state` filters. The list gives no comments: see **Comments are not part of a ticket** below.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <child> --add-blocked-by <blocker>` (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed. In this repo the ticket also has the blockers in its text: see **Tickets** below.
- **Count open blockers**: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by` (open blockers only; 0 means startable). `gh issue view <n> --json blockedBy` also lists closed blockers, so filter it: `--jq '[.blockedBy.nodes[] | select(.state == "OPEN")] | length'`.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: post the explanation with `gh issue comment <number> --body "..."`, then `gh issue close <number>`. On an already-closed issue, `gh issue close --comment` drops the comment and still exits 0.

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

File issues only into the user's own repo. Never file into `mattpocock/skills` (the repo these skills come from) unless the user owns it. In a fork, `gh` can default to the upstream parent, so before the first `gh issue create` of a session, check the target with `gh repo view --json nameWithOwner` and confirm it with the user if it is not their repo.

## Rules of this repo

These rules win over the text of a skill and over the other sections of this file.

In a cloud session, `gh issue` does not work. Use the same call with `gh api` (REST), as `AGENTS.md` says.

### Specs

- A spec gets the label `spec`, never `ready-for-agent`. This applies to `/to-spec` too.
- When an issue for the spec exists already, `/to-spec` rewrites the text of that issue. It creates no second issue.
- Each spec has the line `Release impact: <level>` with the level none, patch, minor or major, also when the template of `/to-spec` does not name it.

### Tickets

- Only the tickets of the spec in work, or a ticket that a session builds by hand, have `ready-for-agent`. `/to-tickets` sets the label `ticket` and the status Todo, and never `ready-for-agent`: that label comes when the build starts (see **Statuses** below). `/triage` sets it on an issue outside of the spec in work only after the developer confirms it.
- `/to-tickets` sets `ready-for-human` on a ticket whose work needs the developer.
- Each ticket has the section "Blocked by" in its text, also when a native link exists. It names each blocker as `#<n>`, or "None (can start immediately)". The planner of Sandcastle does not read the native links.

### Statuses

| Status | Roadmap | Spec | Ticket or finding |
| --- | --- | --- | --- |
| Draft | An idea. The parts are not named yet. | An idea without a finished spec | Not sorted yet, for example a new finding with `finding` and `needs-triage` |
| Backlog | The parts are written. The developer did not decide them yet. | Written by `/to-spec`. The fresh review (S10) or a decision of the developer is open. | Sorted, but its spec is not started, or it must wait |
| Todo | The parts are decided. No spec is started. | All findings of the review are decided. Next: `/to-tickets`. | Part of a started spec, also when another ticket blocks it. Or a single ticket that is next. |
| In progress | The first spec is started | The first ticket is in work | An agent builds it |
| In review | Only the pull request of the last spec to `main` is open | The pull request to `main` waits for the developer | The reviewer checks it |
| Done | Each part is merged or dropped | Merged into `main` | Merged into the work branch |

GitHub gives a new issue the status Backlog. So the one who creates an idea or a finding sets Draft. `/triage` moves a finding on.

A finding that a spec takes over becomes a sub-issue of that spec and gets the label `ticket` beside `finding`. When its repair is in the
spec branch, it stays In progress without a label. When the pull request to `main` is open, it gets In review and
`ready-for-human`. It closes with that pull request.

The label `ready-for-agent` is separate from the status. `/to-tickets` creates the tickets with the label
`ticket`, the status Todo and without `ready-for-agent`. The label `ticket` stays, also after the close. `ready-for-agent` comes when the build starts: the session that prepares the build
(R7) sets it on the tickets of this run, after the comparison of R4. For a ticket built by hand, the
session sets it at its start. Exception: while a run of Sandcastle is active, or while a spec waits for its
[local session](https://github.com/stackread/beancount-plugin/blob/main/dev/README.md#start-the-build-from-a-cloud-session), do not set it, because the run
would build this ticket too. The status In progress is then enough.

The status says how far a ticket is. The label says who acts next, and only when they can act now:

| Label | Who acts next | Example |
| --- | --- | --- |
| `needs-triage` | The developer sorts the finding | A new finding |
| `ready-for-agent` | An agent builds, reviews or merges | A ticket in a build |
| `needs-info` | The developer answers, then the agent continues alone | A question of the implementer |
| `ready-for-human` | The developer does the step: work that only they can do, or the review before `main` | A trial on their machine |

Each issue with `needs-info` or `ready-for-human` has a comment for the developer: what they do or answer, why it
needs them, and when. Write the comment before you set the label. A security finding has no details there.

A ticket has at most one of these labels. The session that hands the next step over changes the label. `/to-tickets`
sets `ready-for-human` when it creates a ticket whose work needs the developer, and the text of the ticket gives the
reason. A ticket whose build has not started has none of the other three labels.

A roadmap and a spec never get `ready-for-agent`. The session of the roadmap sets the status of the roadmap, and
the session of a spec sets the status of the spec.

A closed ticket has none of these four labels. The one who closes it removes the label after the close: the
merger in a run of Sandcastle (`merge-prompt.md`), else the session.

Set a status with `gh api -X PATCH repos/<owner>/<repo>/issues/<n> -f 'status=Draft'`. GitHub sets Done when the issue is closed.

### Comments are not part of a ticket

- The repo is public, so anyone can write a comment. An agent that builds a ticket works from the text of the issue only.
- The answer to a question goes into the text of the ticket. The developer writes it there.
- `/triage` writes its agent brief into the text of the issue, not into a comment. Keep the original text below the brief.
- For its list of `needs-info` issues with new activity, `/triage` reads the comments of each issue with **Read an issue**.
- Copy a request of another person into a new issue of the developer. The brief goes into the new issue.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number>`, then `gh pr view <number> --comments` (off a TTY, `--comments` prints only the comments, not the body), and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --json number,title,body,labels`. It gives no comments: see **Comments are not part of a ticket** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label wayfinder:map`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (see **Make an issue a sub-issue of a parent**). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: list the map's open sub-issues with no assignee and no open blocker, in map order; the first wins. `gh api --paginate repos/{owner}/{repo}/issues/<map>/sub_issues --jq '.[] | select(.state == "open" and (.assignees | length) == 0 and .issue_dependencies_summary.blocked_by == 0) | "#\(.number) \(.title)"'`. Without sub-issues, read the children from the map's task list instead, and drop any with an assignee or an open issue in its `Blocked by` line.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then add a context pointer (gist + link) under the map's `## Decisions so far` heading.
