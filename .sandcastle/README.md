# Build a spec with Sandcastle

This folder is an npm package of its own. Its program, the main file, builds the released tickets
of one spec with [Sandcastle](https://github.com/mattpocock/sandcastle). The decisions and their
reasons are in [ADR 0514](../dev/adr/0514-build-with-sandcastle.md).

The package is not complete. Today, the main file makes the start of a build, brings the next ticket
into the spec branch and stops. The tickets #547 to #549 of
spec [#514](https://github.com/stackread/beancount-plugin/issues/514) add the other steps.

## Start a build

1. Install the packages:

   ```bash
   npm --prefix .sandcastle ci
   ```

2. Create the token of the agents:

   ```bash
   claude setup-token
   ```

3. Copy `.sandcastle/.env.example` to `.sandcastle/.env`, and write the token into it. The file must
   have no other variable.
4. Start the dry run with the number of the spec. It writes nothing:

   ```bash
   npm --prefix .sandcastle run build-spec -- <spec-n> --dry-run
   ```

5. Start the command without `--dry-run`. It writes to GitHub and starts the agents:

   ```bash
   npm --prefix .sandcastle run build-spec -- <spec-n>
   ```

The command needs a login of `gh`. Without `--dry-run`, it also needs macOS 14 or later and the
programs `claude` and `uv`. It prints the spec, its open tickets, the status, the labels and
the blockers of each ticket, and the next ticket.

The command refuses to start in these cases:

- The checkout is not on `main`, or it is not clean.
- The number is not the number of an open issue with the label `spec`.
- The section "Tickets" of the spec has no line `Build: Sandcastle`.
- A released ticket has other blockers in its section "Blocked by" than in the dependencies of GitHub.
- A released ticket names a blocker with its repository or its address, not as `#<n>`.
- A ticket or a blocker is an issue of another repository.
- The command cannot read the state file of the spec.
- The local `.git` has a config key that can start a program or change a server, or a file that can
  change what git shows (`src/git.mts`).

Without `--dry-run`, it also refuses in these cases:

- The section "Classification" of the spec has no clear line `Release impact:`.
- The spec has more than one spec branch, or its spec branch has a commit that GitHub did not verify.
- Another main file builds the same spec. The file `lock-<spec-n>.json` shows it. A later start removes
  the lock of a killed main file.
- The lock file has an unknown form. Delete it only when no main file runs.
- The program `ps` does not start or does not show the main file. The lock needs it.
- The file `.env` is missing, has no token or has another variable.
- The computer has no Seatbelt, or the command already runs in a sandbox.
- A program in the sandbox can find the login of `gh` in the Keychain, or this test gives no clear
  result.
- No ticket is ready for the build. The command finds this only after the steps 1 to 7 of
  [Steps of a start](#steps-of-a-start).

| Exit code | Meaning |
| --- | --- |
| 0 | The dry run is complete. |
| 1 | The command refused to start, a ticket stopped, or git, GitHub or Sandcastle gave an error. Today, also each start without `--dry-run`, because the build of the next ticket does not exist yet. |
| 2 | The arguments are wrong. |

## Steps of a start

1. Take the lock of the spec. The end of the command removes it.
2. Delete the old result file of the spec, also when a later step refuses.
3. Check the checkout, the spec, the blockers and `.env`. Test the Keychain in the sandbox.
4. Read the state file, or create it.
5. Create the spec branch from `main` on GitHub, or check the existing one.
6. When the spec has a release impact, add the changelog fragment `changelog.d/<spec-n>.md` with a
   pull request. The fragment has only the line `Impact:`. The format check of the fragments fails
   until a ticket adds an entry.
7. Compare each open ticket with the state file, and repair what a crash left. This can merge a
   pull request whose commit passed the gates. It can also close a pull request and delete a work
   branch `sandcastle/*`, on GitHub and in the checkout with its worktree. The commits and the changed
   files of this branch are lost. It can also begin the next round.
8. Select the next ticket. [Build of a ticket](#build-of-a-ticket) and
   [Merge of a ticket](#merge-of-a-ticket) have the steps after it.

The table "State at the start" of spec #514 has the rules of step 7. The row "F7, details of ticket
#544" of [ADR 0514](../dev/adr/0514-build-with-sandcastle.md#loop) adds the rules for the next round and
for a lost state file. The function `compareTickets` in `src/start.mts` applies these rules. The table "Labels and status of a ticket" of the spec has the labels.

## Build of a ticket

1. Set the status "In progress".
2. Create the work branch from the newest commit of the spec branch on GitHub, in a worktree in
   `worktrees/`. Install the packages of `ui/` in the sandbox.
3. Start the builder with its prompt. The prompt has the rules of `prompts/builder.md`, the ticket,
   the spec and the comments of the developer on both.
4. Copy the report file of the builder from the worktree to `report-<ticket-n>.json`.
5. Check the gates 1 to 3 in the table. Check the objects in the local `.git` before gate 2
   and before the review. Each object must have the content that its SHA names. A wrong object ends the
   build. Before gate 3, make the worktree equal to the commit. The tests get an empty home folder. Only the
   packages in `ui/node_modules/` stay, so the builder can change them. The CI of the pull request to
   `main` runs the full check with new packages.
6. Make the worktree equal to the commit again. Create an empty home folder for the reviewer.
7. Start the reviewer in the same sandbox, with a new context. Its prompt has the rules of
   `prompts/reviewer.md` and the same texts as the prompt of the builder. It also has the commit of the
   spec branch where the work branch starts.
8. Write the answer of the reviewer into `review-<ticket-n>.json`, and check gate 4.
9. Close the sandbox. This removes the worktree. A worktree with a file that is not in a commit stays.

| Gate | It passes when | Without a pass |
| --- | --- | --- |
| 1. Report | The builder ended with the completion signal and a report file with each field. All its work is in commits on the work branch. No commit names an agent. | Back to the builder. A question of the builder or a security finding stops the ticket. |
| 2. Protected files | The ticket changed no protected file (`src/gates.mts`), or its section "Protected files" names the file in backticks. | The ticket stops. |
| 3. Tests | The tests that code selects pass in the sandbox. | Back to the builder. |
| 4. Review | The reviewer gave an answer that code can read, without a "must" finding, and made no commit. | Back to the builder. A security finding stops the ticket. |

After a repair, the gates start again at gate 1. The gates 1, 3 and 4 together give a ticket back to
the builder at most 3 times in one round. The builder gets the output of the gate. After that, the
ticket stops.

A ticket that stops gets the label `blocked-for-agent`. The command prints the reason.
For a security finding, it prints only the path of the file with the details: the report file or the
answer file.

Gate 3 selects these tests:

- A change in `ui/`: the type check, and the Vitest tests that the change affects.
- Each changed test file `tests/**/test_*.py`.
- Each test file that the report names, in `tests/` or `ui/src/`.

The sandbox is Seatbelt with an open network. It gets one variable of the developer:
`CLAUDE_CODE_OAUTH_TOKEN`. A deny list blocks some tools (row Q6 of
[ADR 0514](../dev/adr/0514-build-with-sandcastle.md#roles-and-rights)). The list is no boundary: another
spelling of a command passes. The list of the reviewer also blocks `Edit`, `Write` and `NotebookEdit`.

`logs/` has the output of the builder and of the reviewer.

## Merge of a ticket

1. Push the commit that passed the gates to the work branch on GitHub, with the login of `gh`. Check
   its SHA on GitHub.
2. File each finding of the report as an issue with the label `finding`. An open finding with the same
   title is a duplicate. Case, marks and spaces do not count. The pull request names the duplicate, and
   no new issue comes.
3. Open the pull request into the spec branch. Its text has the points of the report and the "should"
   findings of the review. It has no closing word, so the ticket stays open.
4. Merge it with the method `squash`, only with the commit that passed.
5. Read the new commit. The command stops in these cases, and each later start stops too:
   - GitHub did not verify the commit.
   - Its author is not the developer.
   - Its message has a line of an agent.
6. Delete the work branch on GitHub and in the checkout, with its worktree.
7. Set the status "In review" and remove the label `ready-for-agent`.

After a stop in step 5, the developer removes the wrong commit from the spec branch and sets the ticket
to "Todo". The label `ready-for-agent` stays. The next start then builds the ticket in a new round.

## State file

`state-<spec-n>.json` holds what GitHub does not show. `src/state-file.mts` describes each field. The
main file writes it before and after each step. Do not change it during a build. Without it, a start
finds the round on GitHub and in the local work branches. These facts are lost:

- the tries,
- the counters of equal failures,
- the commits that passed the gates,
- the order of the tickets after a finding of class 3 (row F19 of ADR 0514).

## Files

| File | Purpose |
| --- | --- |
| `main.mts` | The main file. It connects the adapters to the build. |
| `prompts/builder.md` | The rules for the builder and the form of its report file. |
| `prompts/reviewer.md` | The rules for the reviewer and the form of its answer. |
| `src/build-spec.mts` | The build of one spec: the arguments, the conditions of the start and the output. |
| `src/build-ticket.mts` | The build of one ticket: the work branch, the builder, gate 1, the order of the gates and the repairs. |
| `src/config.mts` | Reads the name of the repository and the login of the developer from `.claude/workflow/config.md`. |
| `src/gates.mts` | The gates 2 and 3: the protected files and the tests. |
| `src/git.mts` | The adapter for git. Each command of git that the main file runs outside the sandbox goes through it. Sandcastle runs its own commands. |
| `src/github.mts` | The adapter for GitHub, with `gh api`. Each later call of GitHub goes through it. |
| `src/issue-text.mts` | Reads the sections of an issue: the line `Build: Sandcastle`, the release impact, the blockers and the protected files. It also reads the round of a machine comment. |
| `src/lock.mts` | The lock of a spec. |
| `src/merge-ticket.mts` | The merge of a ticket: the push, the issues for the findings, the pull request and its text. |
| `src/names.mts` | The names of the branches. |
| `src/program.mts` | Runs a program with an argument list, without a shell. |
| `src/prompt.mts` | Puts the prompts of the builder and of the reviewer together. |
| `src/refusal.mts` | The error for a problem that the developer can repair. |
| `src/report.mts` | Checks the report file of the builder. |
| `src/review.mts` | Gate 4: it starts the reviewer and checks its answer. |
| `src/safe-text.mts` | The function `safeText`, and `safeTitle` for a title. Each text for GitHub goes through it, except a fixed text of the main file. |
| `src/sandbox.mts` | The sandbox, the two agents with their deny lists, the check of `.env` and the test of the Keychain. |
| `src/select-ticket.mts` | Decides which ticket is next. |
| `src/spec-branch.mts` | Creates the spec branch and the changelog fragment. |
| `src/start.mts` | The start: it compares GitHub with the state file. |
| `src/state-file.mts` | Reads and writes the state file. |
| `src/ticket-steps.mts` | The changes of the label and the status: build, merged, sent back, stopped. The step "merged" also merges the pull request, checks the commit and deletes the work branch. |
| `tests/*.test.mts` | The tests of `src/`. `github.test.mts` also tests `src/program.mts`. `package.test.mts` tests `src/config.mts`, the package, the ignored files, the step of `tools/check.sh` and Sandcastle with a fake agent. |
| `tests/fakes/` | `FakeGit` and `FakeGitHub` have the interfaces of the adapters. `claude`, `npm`, `npx`, `uv` and `security` are fake programs for the sandbox. |
| `tests/build-world.mts` | A spec with two tickets on the fakes, and a loop with a builder that always succeeds. |
| `tests/sandbox-world.mts` | A spec with one ticket on real git repositories, with the fake programs. |
| `tests/temporary-repository.mts` | A git repository in a temporary folder, for the tests. |
| `package.json`, `package-lock.json` | The packages, each with an exact version. |
| `tsconfig.json` | The settings of the type check. |
| `.env.example` | The name of the variable that `.env` needs for a build. |
| `.gitignore` | The local files of a build: the token, the folders of Sandcastle, the state files, the report files, the answer files, the result files and the lock files. |

## Checks

`tools/check.sh --part ui` runs the type check and the tests in its last step. To run only the
tests:

```bash
npm --prefix .sandcastle test
```

The tests make no network call. They use the real package `@ai-hero/sandcastle` with
`noSandbox()`, the fakes and temporary git repositories.
