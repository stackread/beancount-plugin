# Build a spec with Sandcastle

This folder is an npm package of its own. Its program, the main file, builds the released tickets
of one spec with [Sandcastle](https://github.com/mattpocock/sandcastle). The decisions and their
reasons are in [ADR 0514](../dev/adr/0514-build-with-sandcastle.md).

The package is not complete. Today, the main file makes the start of a build, names the next ticket
and stops. It builds no ticket. The tickets #545 to #549 of spec
[#514](https://github.com/stackread/beancount-plugin/issues/514) add the build.

## Start a build

1. Install the packages:

   ```bash
   npm --prefix .sandcastle ci
   ```

2. Start the dry run with the number of the spec. It writes nothing:

   ```bash
   npm --prefix .sandcastle run build-spec -- <spec-n> --dry-run
   ```

3. Start the command without `--dry-run`. It writes to GitHub:

   ```bash
   npm --prefix .sandcastle run build-spec -- <spec-n>
   ```

The command needs a login of `gh`. It prints the spec, its open tickets, the status, the labels and
the blockers of each ticket, and the next ticket.

The command refuses to start in these cases:

- The checkout is not on `main`, or it is not clean.
- The number is not the number of an open issue with the label `spec`.
- The section "Tickets" of the spec has no line `Build: Sandcastle`.
- A released ticket has other blockers in its section "Blocked by" than in the dependencies of GitHub.
- A released ticket names a blocker with its repository or its address, not as `#<n>`.
- A ticket or a blocker is an issue of another repository.
- The command cannot read the state file of the spec.
- The git config of the repository has a key that can start a program or change a server
  (`src/git.mts`).

Without `--dry-run`, it also refuses in these cases:

- The section "Classification" of the spec has no clear line `Release impact:`.
- The spec has more than one spec branch, or its spec branch has a commit that GitHub did not verify.

| Exit code | Meaning |
| --- | --- |
| 0 | The dry run is complete. |
| 1 | The command refused to start, or git or GitHub gave an error. Today, also each start without `--dry-run`, because the build of a ticket does not exist yet. |
| 2 | The arguments are wrong. |

## Steps of a start

1. Delete the old result file of the spec, also when a later step refuses.
2. Read the state file, or create it.
3. Create the spec branch from `main` on GitHub, or check the existing one.
4. When the spec has a release impact, add the changelog fragment `changelog.d/<spec-n>.md` with a
   pull request. The fragment has only the line `Impact:`. The format check of the fragments fails
   until a ticket adds an entry.
5. Compare each open ticket with the state file, and repair what a crash left. This can merge a
   pull request whose commit passed the gates. It can also close a pull request and delete a work
   branch `sandcastle/*`, on GitHub and in the checkout with its worktree. The commits and the changed
   files of this branch are lost. It can also begin the next round.
6. Select the next ticket.

The table "State at the start" of spec #514 has the rules of step 5. The row "F7, details of ticket
#544" of [ADR 0514](../dev/adr/0514-build-with-sandcastle.md#loop) adds the rules for the next round and
for a lost state file. The function `compareTickets` in `src/start.mts` applies these rules. The table "Labels and status of a ticket" of the spec has the labels.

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
| `src/build-spec.mts` | The build of one spec: the arguments, the conditions of the start and the output. |
| `src/config.mts` | Reads the name of the repository and the login of the developer from `.claude/workflow/config.md`. |
| `src/git.mts` | The adapter for git. Each later command of git goes through it. |
| `src/github.mts` | The adapter for GitHub, with `gh api`. Each later call of GitHub goes through it. |
| `src/issue-text.mts` | Reads the sections of an issue: the line `Build: Sandcastle`, the release impact and the blockers. It also reads the round of a machine comment. |
| `src/names.mts` | The names of the branches. |
| `src/program.mts` | Runs a program with an argument list, without a shell. |
| `src/refusal.mts` | The error for a problem that the developer can repair. |
| `src/safe-text.mts` | The function `safeText`. Each text for GitHub goes through it, except a fixed text of the main file. |
| `src/select-ticket.mts` | Decides which ticket is next. |
| `src/spec-branch.mts` | Creates the spec branch and the changelog fragment. |
| `src/start.mts` | The start: it compares GitHub with the state file. |
| `src/state-file.mts` | Reads and writes the state file. |
| `src/ticket-steps.mts` | The changes of the label and the status: build, merged, sent back, stopped. |
| `tests/*.test.mts` | The tests of `src/`. `github.test.mts` also tests `src/program.mts`. `package.test.mts` tests `src/config.mts`, the package, the ignored files, the step of `tools/check.sh` and Sandcastle with a fake agent. |
| `tests/fakes/` | `FakeGit` and `FakeGitHub` have the interfaces of the adapters. `claude` is a fake agent. |
| `tests/build-world.mts` | A spec with two tickets on the fakes, and a loop with a builder that always succeeds. |
| `tests/temporary-repository.mts` | A git repository in a temporary folder, for the tests. |
| `package.json`, `package-lock.json` | The packages, each with an exact version. |
| `tsconfig.json` | The settings of the type check. |
| `.env.example` | The name of the variable that `.env` needs for a build. |
| `.gitignore` | The local files of a build: the token, the folders of Sandcastle, the state files, the report files and the result files. |

## Checks

`tools/check.sh --part ui` runs the type check and the tests in its last step. To run only the
tests:

```bash
npm --prefix .sandcastle test
```

The tests make no network call. They use the real package `@ai-hero/sandcastle` with
`noSandbox()`, the fakes and temporary git repositories.
