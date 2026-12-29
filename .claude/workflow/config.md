# Workflow config

The facts of this repository for the skills of the package `agent-dev-workflow`. A skill reads a
fact here, not from a literal path. This file holds only facts, no rules. This repository changes
only this file of the package copy (R3-Q4 of spec #336, spec #408).

## Repository

- Owner/repo: `stackread/beancount-plugin`
- Default branch: `main`
- Commit author: `b0r1sp <b0r1sp@users.noreply.github.com>`
- Package repository: `stackread/agent-dev-workflow`. The repository is archived and takes no
  issue.

## Check command

- Check command: `tools/check.sh`. The CI runs the same command on each pull request to
  `main` (`.github/workflows/tests.yml`). No run starts for a pull request into another branch.
- Check command on the spec branch (step 12): `tools/check.sh`
- Hosts that the check command needs in a local session: `registry.npmjs.org`, `pypi.org`,
  `files.pythonhosted.org`
- Parts of the check command: `python`, `ui` (`tools/check.sh --part python`,
  `tools/check.sh --part ui`)

## Labels

| Label | Color | Meaning |
| --- | --- | --- |
| `spec` | `5319e7` | A spec issue. |
| `ticket` | `0e8a16` | A ticket issue, sub-issue of a spec. |
| `ready-for-agent` | `fbca04` | A released ticket. |
| `blocked` | `d93f0b` | A ticket that waits for the developer. |
| `blocked-for-agent` | `b60205` | A ticket of a Sandcastle build that waits for the developer (ADR 0514). |
| `finding` | `c5def5` | A finding beside the main work. |
| `idea` | `d4c5f9` | A placeholder spec: an idea without a grilling. |
| `roadmap` | `1d76db` | A roadmap: the specs of one goal and the state of each. It is not a spec. |

## Standards

The skills `grilling`, `feature-design` and `write-docs` read these keys.

- Design standard: `dev/design-standard.md`, modules in `dev/design-standard/`
- Language standard: `dev/language-standard.md`, modules in `dev/language-standard/`
- UI checker: `python3 tools/check_ui_standard.py <changed files>`
- Pattern catalog: `dev/design/patterns.md`
- Reference catalog: `dev/design/references.md`
- Research folder: none

## Surfaces of the end user

- The chat in Claude Code and Claude Desktop: the answers, the commands and the skills of the
  plugin (`plugin/commands/`, `plugin/skills/`).
- The page "Haushaltsbuch" in the browser (`ui/`), shipped as
  `plugin/mcp/beancount_mcp/webui/`.
- The Excel workbook of the report.
- The end-user docs (`docs/`, `README.md`, `plugin/README.md`).

The skill `feature-design` reads these keys for a prototype (step 6).

- UI source: `ui/`
- Demo data: `ui/src/demo/`
- Dev server: `npm run dev` in `ui`, at `http://localhost:5173`
- Screenshot tool: `node tools/ui_look.mjs <url> <png>`

## Generated files

- `plugin/mcp/beancount_mcp/webui/` (the shipped page). Build command:
  `npm --prefix ui run build:page`. The rule is in `AGENTS.md` (R3-Q6 of spec #336).

## Release

- Release command: `uv run --project plugin python tools/release.py`. It calculates the version
  from the levels of the changelog fragments, writes the version and moves the fragments into
  `## <version> - <date>` of the changelog. It prints the new section. `--next-version` prints
  only the calculated version. `--notes <version>` prints the section of a released version.
- Tag workflow: `.github/workflows/release.yml`. On the merge of `release/<version>` into the
  default branch, it creates the tag `v<version>` and the GitHub release.
- Release branch: `release/<version>`
- Work branch of a release: `release-work/<version>`. The agent commits the release there. Its PR is
  squash-merged into the release branch.
- Merge method of the release PR into the default branch: merge commit
- Release steps: `dev/README.md`, section "Make a release"

## Docs

The skill `write-docs` reads these keys.

- End-user docs: `README.md`, `plugin/README.md`, `docs/`
- End-user docs folder: `docs/`
- Docs site navigation: `mkdocs.yml`
- Developer docs: `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `dev/`, `.claude/skills/`,
  `.sandcastle/README.md`, `.sandcastle/prompts/`, this file
- Entry for developers: `dev/README.md`
- Changelog: `docs/changelog.md`
- Changelog fragments: `changelog.d/<n>.md` (`<n>`: the number of the spec, or of the issue or
  the PR of a change without a spec), or `changelog.d/<GHSA-id>.md` for a confidential security
  fix
- Format of the changelog fragments: `changelog.d/README.md`
- Docs check: `tools/check.sh`, part `python`: step "Docs site" (`mkdocs build --strict`) and
  `tests/test_design_docs.py` (relative links)
- Workflow version: `.claude/workflow/VERSION`
- Diagram of the workflow: none
- ADR folder: `dev/adr/`
- Run folder of `feature-design`: `dev/design/runs/`
