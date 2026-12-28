# Build a spec with Sandcastle

This folder is an npm package of its own. Its program, the main file, builds the released tickets
of one spec with [Sandcastle](https://github.com/mattpocock/sandcastle). The decisions and their
reasons are in [ADR 0514](../dev/adr/0514-build-with-sandcastle.md).

The package is not complete. Today, the main file reads a spec and prints what it would do. It
builds nothing and writes nothing to GitHub. The tickets #544 to #549 of spec
[#514](https://github.com/stackread/beancount-plugin/issues/514) add the build.

## Dry run

1. Install the packages:

   ```bash
   npm --prefix .sandcastle ci
   ```

2. Start the dry run with the number of the spec:

   ```bash
   npm --prefix .sandcastle run build-spec -- <spec-n> --dry-run
   ```

The command needs a login of `gh`. It prints the spec, its open tickets, and the labels and the
blockers of each ticket. It takes the blockers from the section "Blocked by" of the ticket.

The command refuses to start in these cases:

- The checkout is not on `main`, or it is not clean.
- The number is not the number of an open issue with the label `spec`.
- The section "Tickets" of the spec has no line `Build: Sandcastle`.
- The git config of the repository has a key that can start a program or change a server
  (`src/git.mts`).

| Exit code | Meaning |
| --- | --- |
| 0 | The dry run is complete. |
| 1 | The command refused to start, or git or GitHub gave an error. |
| 2 | The arguments are wrong. |

## Files

| File | Purpose |
| --- | --- |
| `main.mts` | The main file. It connects the adapters to the build. |
| `src/build-spec.mts` | The build of one spec: the arguments, the conditions of the start and the dry run. |
| `src/config.mts` | Reads the name of the repository from `.claude/workflow/config.md`. |
| `src/git.mts` | The adapter for git. Each later command of git goes through it. |
| `src/github.mts` | The adapter for GitHub, with `gh api`. Each later call of GitHub goes through it. |
| `src/issue-text.mts` | Reads the sections of an issue: the line `Build: Sandcastle` and the blockers. |
| `src/program.mts` | Runs a program with an argument list, without a shell. |
| `src/safe-text.mts` | The function `safeText`. Each later text for GitHub goes through it. |
| `tests/*.test.mts` | The tests, one file for each file of `src/` with logic. `package.test.mts` checks the package, the ignored files, the step of `tools/check.sh` and Sandcastle with a fake agent. |
| `tests/fakes/` | `FakeGit` and `FakeGitHub` have the interfaces of the adapters. `claude` is a fake agent. |
| `tests/temporary-repository.mts` | A git repository in a temporary folder, for the tests. |
| `package.json`, `package-lock.json` | The packages, each with an exact version. |
| `tsconfig.json` | The settings of the type check. |
| `.env.example` | The name of the variable that `.env` needs for a build. |
| `.gitignore` | The local files of a build. |

git ignores these local files:

| File | Content |
| --- | --- |
| `.env` | The token of the agents. |
| `logs/`, `locks/`, `worktrees/` | The folders that Sandcastle writes. |
| `node_modules/` | The installed packages. |
| `state-<spec-n>.json` | The state file of a spec. |
| `report-<n>.json` | The report file of a ticket. |
| `result-<spec-n>.json` | The result file of a spec. |

## Checks

`tools/check.sh --part ui` runs the type check and the tests in its last step. To run only the
tests:

```bash
npm --prefix .sandcastle test
```

The tests make no network call. They use the real package `@ai-hero/sandcastle` with
`noSandbox()`, the fakes and temporary git repositories.
