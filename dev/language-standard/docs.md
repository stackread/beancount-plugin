# Language standard: Documentation for end users

This file is a module of the language standard. Its core is [`dev/language-standard.md`](../language-standard.md).
The rules of this module are now in the skill
[`write-user-docs`](../../.claude/skills/write-user-docs/SKILL.md). They are mandatory in the same way. This file keeps
the addresses of old links and the licence notice of the source.

## Structure of the end-user docs folder

The structure is in [`write-user-docs`](../../.claude/skills/write-user-docs/SKILL.md#structure-of-the-docs).

## Command description

The rule for the `description` of a command is L-23 in [`text.md`](text.md#description-of-a-command).

## Sources and licence

The skill [`write-user-docs`](../../.claude/skills/write-user-docs/SKILL.md) with its templates and the skill
[`write-dev-docs`](../../.claude/skills/write-dev-docs/SKILL.md) adapt text from the repository
`github.com/mattpocock/skills` by Matt Pocock (MIT licence):

- `.agents/writing-docs.md`, version 1.3.2: the page template for a command, the question hunt.
- `skills/in-progress/perfect-docs/` (`SKILL.md`, `learn.md`, `guides.md`, `reference.md`,
  `links.md`, `style.md`): the structure, the one-home rule and the checks. This skill is not in
  version 1.3.2. The adapted text is from the branch `main`, commit `adadb05` of 2026-11-30. The rules
  for redirects and aliases are from commit `558baad`. This repository takes only its structure, its
  terms and its checks, because it is in progress.

The text came into this file, and on 2026-12-30 from this file into the two skills (spec #598), from
the package `stackread/agent-dev-workflow` (MIT licence). The adapted text is the version to use in
this repository.

This licence notice also covers the text that the skill [`review-spec`](../../.claude/skills/review-spec/SKILL.md) adapts
([`THIRD_PARTY_LICENSES.md`](../../THIRD_PARTY_LICENSES.md#adapted-texts)). The licence of the originals:

```
MIT License

Copyright (c) 2026 Matt Pocock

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
