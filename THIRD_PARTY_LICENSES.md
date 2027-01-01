# Third-party licences

This file lists the work of other projects that the plugin uses or adapts. The plugin itself has
the MIT licence in [`LICENSE`](LICENSE). Each row gives the licence and the file or link that
holds the licence notice. This file states facts only. It is not legal advice.

`tests/test_docs.py` checks this file ([rules of the check](dev/README.md#tests)).

## Runtime packages

The repository does not contain these packages. On the first start, uv installs them from PyPI
into `plugin/.venv`. The table lists each entry of `dependencies` in
[`plugin/pyproject.toml`](plugin/pyproject.toml). uv also installs the dependencies of these
packages. Each installed package keeps its licence in its metadata in `plugin/.venv`.

The licence and the project link come from the installed metadata. The licence column is the
field `License-Expression`, else the field `License` if it has one line of at most 80 characters,
else the licence classifier. The project link is the source repository, else `Home-page`.

| Package | Licence | Project |
| --- | --- | --- |
| `mcp` | MIT | <https://github.com/modelcontextprotocol/python-sdk> |
| `pydantic` | MIT | <https://github.com/pydantic/pydantic> |
| `uvicorn` | BSD-3-Clause | <https://github.com/Kludex/uvicorn> |
| `starlette` | BSD-3-Clause | <https://github.com/Kludex/starlette> |
| `beancount` | GPL-2.0-only | <https://github.com/beancount/beancount> |
| `beanquery` | GNU General Public License v2 (GPLv2) | <https://github.com/beancount/beanquery> |
| `beangulp` | GNU General Public License v2 (GPLv2) | <https://github.com/beancount/beangulp> |
| `xlrd` | BSD | <http://www.python-excel.org/> |
| `dulwich` | Apache-2.0 OR GPL-2.0-or-later | <https://github.com/dulwich/dulwich> |

## Packages of ui

`npm ci` installs these packages from the npm registry into `ui/node_modules`. The table
lists each entry of `dependencies` in [`ui/package.json`](ui/package.json). Each
installed package keeps its licence notice in its folder in `ui/node_modules`. The notice
of the `@elastic` packages is `LICENSE.txt`: Elastic License 2.0 or Server Side Public License v1,
and Apache License 2.0 for the files whose header states it.

The shipped page is the build of `ui` in `plugin/mcp/beancount_mcp/webui/`. The files in
its directory `assets/` contain the code of these packages and of the packages that they need. The
file [`LICENSES.txt`](plugin/mcp/beancount_mcp/webui/LICENSES.txt) of the shipped page lists each
package in the bundle with its version, its licence and the text of its licence notice. The build
writes it ([The shipped page](ui/README.md#the-shipped-page)).

| Package | Licence | Project |
| --- | --- | --- |
| `react`, `react-dom` | MIT | <https://github.com/facebook/react> |
| `@elastic/eui`, `@elastic/eui-theme-borealis` | Elastic License 2.0 or SSPL v1 | <https://github.com/elastic/eui> |
| `@elastic/charts` | Elastic License 2.0 or SSPL v1 | <https://github.com/elastic/elastic-charts> |
| `@elastic/datemath` | Apache-2.0 | <https://www.npmjs.com/package/@elastic/datemath> |
| `@emotion/react`, `@emotion/css` | MIT | <https://github.com/emotion-js/emotion> |
| `moment` | MIT | <https://github.com/moment/moment> |
| `moment-timezone` | MIT | <https://github.com/moment/moment-timezone> |

## Fonts of the diagrams

`npm ci` in `ui` also installs these two fonts, as dev dependencies. Only
[`tools/render_diagram.mjs`](tools/render_diagram.mjs) uses them, to draw the text in the PNG of a
diagram. The repository, the shipped page and the plugin contain no font file. Each installed package
keeps its licence notice in its file `LICENSE`.

| Package | Font | Licence | Project |
| --- | --- | --- | --- |
| `@fontsource/inter` | Inter, © 2020 The Inter Project Authors | OFL-1.1 | <https://github.com/rsms/inter> |
| `@fontsource/roboto-mono` | Roboto Mono, © 2015 The Roboto Mono Project Authors | OFL-1.1 | <https://github.com/googlefonts/robotomono> |

## Packages of the docs site

`npm ci` installs these packages from the npm registry into `docs-site/node_modules`. The table
lists each entry of `dependencies` in [`docs-site/package.json`](docs-site/package.json).
`tests/docs_site/test_site_licences.py` compares both. The notice of the `@elastic` packages is
`LICENSE.txt`, as for the [packages of ui](#packages-of-ui).

The scripts and styles of the docs site contain code of these packages and of the packages that they
need. The site publishes the file `LICENSES.txt`, and the footer of each page links to it. The file
lists each package with code in the scripts and styles, with its version, its licence and the text of
its licence notice. The build writes it
([Docs site](dev/README.md#docs-site)).

| Package | Licence | Project |
| --- | --- | --- |
| `@docusaurus/core` | MIT | <https://github.com/facebook/docusaurus> |
| `@docusaurus/plugin-client-redirects` | MIT | <https://github.com/facebook/docusaurus> |
| `@docusaurus/plugin-content-docs` | MIT | <https://github.com/facebook/docusaurus> |
| `@docusaurus/plugin-content-pages` | MIT | <https://github.com/facebook/docusaurus> |
| `@docusaurus/plugin-sitemap` | MIT | <https://github.com/facebook/docusaurus> |
| `@docusaurus/plugin-svgr` | MIT | <https://github.com/facebook/docusaurus> |
| `@docusaurus/theme-classic` | MIT | <https://github.com/facebook/docusaurus> |
| `@elastic/charts` | Elastic License 2.0 or SSPL v1 | <https://github.com/elastic/elastic-charts> |
| `@elastic/eui` | Elastic License 2.0 or SSPL v1 | <https://github.com/elastic/eui> |
| `@elastic/eui-docusaurus-preset` | Elastic License 2.0 or SSPL v1 | <https://github.com/elastic/eui> |
| `@elastic/eui-docusaurus-theme` | Elastic License 2.0 or SSPL v1 | <https://github.com/elastic/eui> |
| `@emotion/css` | MIT | <https://github.com/emotion-js/emotion> |
| `@emotion/react` | MIT | <https://github.com/emotion-js/emotion> |
| `docusaurus-lunr-search` | MIT | <https://github.com/lelouch77/docusaurus-lunr-search> |
| `mdast-util-from-markdown` | MIT | <https://github.com/syntax-tree/mdast-util-from-markdown> |
| `mdast-util-to-string` | MIT | <https://github.com/syntax-tree/mdast-util-to-string> |
| `null-loader` | MIT | <https://github.com/webpack-contrib/null-loader> |
| `react` | MIT | <https://github.com/facebook/react> |
| `react-dom` | MIT | <https://github.com/facebook/react> |

The package `inline-style-parser` 0.1.1 contains no licence notice. Its README names the notice of the
project [`css`](https://github.com/reworkcss/css/blob/v2.2.4/LICENSE) 2.2.4 (MIT licence). The
folder `docs-site/plugins/notices/` holds an unchanged copy of this notice for `LICENSES.txt`.

The package `@elastic/eui-docusaurus-theme` contains a copy of the styles of
[Infima](https://github.com/facebookincubator/infima/blob/v0.2.0-alpha.45/LICENSE) (MIT licence) and
does not name its notice. The same folder holds an unchanged copy of the notice for `LICENSES.txt`.

The package `docusaurus-lunr-search` contains styles with the copyright line of an early version of
[Docusaurus](https://github.com/facebook/docusaurus/blob/v2.0.0-alpha.36/LICENSE) (MIT licence) and does
not contain the licence that they name. The same folder holds an unchanged copy of the notice of
version 2.0.0-alpha.36, which has this copyright line, for `LICENSES.txt`.

## Copied skills

The folder `.claude/skills/` holds unchanged copies of 27 skills and three own skills. The copies are
from the repository [`github.com/mattpocock/skills`](https://github.com/mattpocock/skills) by Matt
Pocock (MIT licence).
[`skills-lock.json`](skills-lock.json) names the commit of each one. The licence notice is in
[`docs.md`, "Sources and licence"](dev/language-standard/docs.md#sources-and-licence).

## Adapted texts

The skill [`write-user-docs`](.claude/skills/write-user-docs/SKILL.md) with its templates in
`.claude/skills/write-user-docs/templates/` and the skill
[`write-dev-docs`](.claude/skills/write-dev-docs/SKILL.md) adapt text from the repository
[`github.com/mattpocock/skills`](https://github.com/mattpocock/skills) by Matt Pocock (MIT licence):
`.agents/writing-docs.md` and `skills/in-progress/perfect-docs/`. The source and the licence notice
are in [`docs.md`, "Sources and licence"](dev/language-standard/docs.md#sources-and-licence).

The skill [`review-spec`](.claude/skills/review-spec/SKILL.md) adapts text from the skill
[`red-team`](https://github.com/QuantaOverflow/mattpocock-skills/blob/3b54bd9f1f9a7fd1ef7b652c071678213b85878b/skills/engineering/red-team/SKILL.md)
in a fork of the same repository by the GitHub user QuantaOverflow (MIT licence), commit `3b54bd9`: the main question, the
two quotes for a conflict with the code, and the form of a repair. The licence notice of the original repository is in
[`docs.md`, "Sources and licence"](dev/language-standard/docs.md#sources-and-licence).

The skills `write-user-docs` and `write-dev-docs` also adapt parts of the skill
[`technical-writer`](https://github.com/curiositech/some_claude_skills/blob/f3688811a5be25896a1522bb3161532728d2db30/.claude/skills/technical-writer/SKILL.md)
by Erich Owens (MIT licence), commit `f368881`: the four types of pages, the needs at the start, all steps,
tested examples, the help for problems and current pictures. Its licence notice:

```
MIT License

Copyright (c) 2025 Erich Owens

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The style guide of the diagrams, [`dev/diagram-style.md`](dev/diagram-style.md), is a changed copy of
`skills/diagram-design/references/style-guide.md` of the plugin
[`diagram-design`](https://github.com/cathrynlavery/diagram-design), version 2.6, by Cathryn Lavery (MIT
licence). The repository contains no code of the plugin. Its licence notice:

```
MIT License

Copyright (c) 2025 Cathryn Lavery

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The files in `docs/agents/` adapt the templates of the skill `setup-matt-pocock-skills`
(`skills/engineering/setup-matt-pocock-skills/`, version 1.3.2) of the same repository and the same
licence. The licence notice is in
[`docs.md`, "Sources and licence"](dev/language-standard/docs.md#sources-and-licence).

The files in `.sandcastle/` adapt the template `parallel-planner-with-review` of the package
[`@ai-hero/sandcastle`](https://www.npmjs.com/package/@ai-hero/sandcastle), version 0.21.0, by Matt
Pocock (MIT licence). The licence notice has the same text and the same copyright line as the notice
in [`docs.md`, "Sources and licence"](dev/language-standard/docs.md#sources-and-licence).

## Sources of the design and language rules

The design standard and the language standard take rules from other products and guides, for
example Elastic UI. The repository contains no code from these sources. The sources,
with their versions and dates, are in [`dev/design/references.md`](dev/design/references.md).
