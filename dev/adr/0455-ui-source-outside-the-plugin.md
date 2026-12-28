# ADR 0455: The UI source is in ui/, outside the installed plugin

Status: accepted, 2026-12-28. Changes
[ADR 0011](0011-browser-ui-on-the-mcp-server.md) and
[ADR 0041](0041-eui-component-library.md): the UI source moves from `plugin/ui/` to `ui/`, and the
shipped page holds its JavaScript as gzip files.

## Context

The marketplace installs from git and copies only the folder `plugin/`
(`.claude-plugin/marketplace.json`, source `./plugin`). Until this spec, `plugin/` held the source
of the page "Haushaltsbuch" (`plugin/ui/`) and the built page
(`plugin/mcp/beancount_mcp/webui/`). The end user needs only the built page.

The developer reviewed the page on 2026-12-20 and asked: "Should `plugin/ui` be a separate
package?" and "The UI should have a small footprint in the delivered skill." Spec #455 answers
both. Its UI class is K0: no page, view, element or text changes.

Measured facts before the spec (commit a04a6a2, 2026-12-20, release 0.4.0):

| Part | Raw | Gzip |
| --- | --- | --- |
| `webui/assets/index.js` | 3,962 kB | 928 kB |
| `webui/assets/icons.js` | 1,154 kB | 250 kB |
| `webui/` total | 5,220 kB | 1,196 kB |
| `plugin/ui/` in the installed plugin | about 2,900 kB | — |

- The installed folder `plugin/` had about 9.0 MB.
- The tracked files of `plugin/ui/` had 2,500,762 bytes directly before the move. The table has
  the number of spec #455.
- `index.js` held code that no page uses: the languages of `refractor` (588 kB), the data of all
  time zones of `moment-timezone` (725 kB) and the demo data (25 kB).
- `icons.js` held 534 icon files of EUI. The app code names 35 icons.
- Two builds of the same sources give the same bytes.
- The file server of the page sent the files without compression.
- About 50 files named the path `plugin/ui`.

## Decision

1. **The UI source is in `ui/`** in the root of this repository, outside `plugin/` (Q2). Reason:
   the installation copies only `plugin/`, so an installation does not hold a folder outside it. One
   `git mv` moves it, and git keeps the history of each file.
2. **No package and no second repository** (Q3). Reason: no other project uses the UI. A package
   needs a registry, a version and a release of its own. A second repository splits a change of a
   tool and its page into two pull requests.
3. **The built page stays in git**, in `plugin/mcp/beancount_mcp/webui/`, and only the release
   builds and commits it (Q4). Reason: the end user has no Node.js, and the marketplace installs
   from git without a build step. A build in each ticket adds about 0.9 MB to the repository, and
   two builds on two branches give a merge conflict.
4. **The JavaScript of the page ships as gzip files** (Q7). Git holds each script only as
   `assets/<name>.js.gz`. The server of the page sends its bytes with `Content-Encoding: gzip`
   for the address `assets/<name>.js`. Reason: the script is the largest part of the page, and
   each browser that runs the page accepts gzip. The gzip file depends only on the bytes of the
   script, so the comparison of the shipped page with a fresh build still works.
5. **The list of the bundled icons is the contract of the page** (Q11). The page holds only the
   icons of `ui/src/app/bundledIcons.ts`: the icons that the app and its EUI components use. A
   later page definition selects only from the list. A spec that needs a new icon adds it to the
   list.

Measured facts after the spec (fresh page build of the spec branch, 2026-12-28):

| Part | Bytes |
| --- | --- |
| `webui/assets/index.js.gz` | 799,188 |
| `webui/LICENSES.txt` | 103,826 |
| `webui/index.html` | 318 |
| `webui/sources.sha256` | 65 |
| `webui/` total | 903,397 |
| `plugin/` without `webui/` (tracked files) | 948,098 |

- The built page has 903,397 bytes. The page of release 0.4.0 has 5,219,774 bytes.
- The page holds 47 icon files of EUI, not 534.
- `plugin/` without `webui/` has 948,098 bytes. With `plugin/ui/` it had about 3.4 MB.
- The limits of the spec are 1.0 MB for `webui/` and 1.5 MB for the rest of `plugin/` (Q12).
  1 MB is 1,000,000 bytes, counted over the files that git tracks.

## Alternatives

- **Keep the source in `plugin/ui/`:** not selected (Q2). Each installation then holds about
  2.5 MB that the end user never needs.
- **An npm package or a repository for the UI:** not selected (Q3). See decision 2.
- **Build the page at the installation or at the first start:** not selected (Q4). The end user
  has no Node.js.
- **Lazy chunks:** not selected (Q6). The page is local, and the start page needs the charts.
- **Plain scripts and a server that compresses each answer:** not selected (Q7). The disk of the
  end user then still holds the plain scripts, and the size on the disk is the goal (Q1).
- **All icons of EUI in the page:** not selected (Q11). 534 icon files made 795 kB.

## Consequences

- Each tool, test, workflow and document names `ui/`. The keys "UI source", "Demo data" and
  "Dev server" and the sections "Generated files" and "Surfaces of the end user" of
  `.claude/workflow/config.md` have the new path. The build
  command is `npm --prefix ui run build:page`.
- `CLONE_PAGE` of `plugin/mcp/beancount_mcp/webui.py` is `ui/dist/` in the root of a clone. An
  installed plugin has no such folder and serves the shipped page.
- The old ADRs and the run folders in `dev/design/runs/` keep the path `plugin/ui`: they describe
  the state of their date.
- The numbers of the installed plugin change with the next release: a ticket does not commit
  `webui/`.
- An icon outside the list shows as an empty area in the shipped page, with a message on the
  console. Three checks find it ([The icons of the page](../../ui/README.md#the-icons-of-the-page)).
- The size of the git history does not change (Q1). The spec does not rewrite the history.
- Ticket #496 adds the check of the two limits to `tools/check.sh` (Q13).

## Sources

- Spec #455 with its decisions Q1 to Q15 and its section "Measured facts".
- Tickets #490 to #495 of the spec. The home of the rules of the shipped page is
  [`ui/README.md`](../../ui/README.md#the-shipped-page).
