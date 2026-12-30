# Changelog fragments

A fragment holds the changelog entries of one change until its release. Write the entries into a
fragment, not into `docs/changelog.md`. The release moves the fragments into `docs/changelog.md`
and deletes them. So parallel changes do not write into the same section of the changelog.
This file is the home of the format (spec #513, decisions C1 to C3, C5 and C6).

## Which change has a fragment

- A change of a file in `plugin/` or in `ui/` has a fragment, also when the end user sees nothing. `ui/`
  is the source of the page that the plugin ships.
- A change of no file in `plugin/` and of no file in `ui/` has no fragment.

## Name

A fragment has one of two names. A file with another name stops the release.

| Name | Pattern | For |
| --- | --- | --- |
| `<n>.md` | `^\d+\.md$` | A spec: `<n>` is the number of the spec. A change without a spec: `<n>` is the number of its issue or its PR. |
| `<GHSA-id>.md` | `^GHSA-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}\.md$` | A confidential security fix: the ID of its security advisory on GitHub. Such a fragment is an advisory fragment. |

## Line `Impact:`

The first line of a fragment states the level of its release: `Impact: major`, `Impact: minor`
or `Impact: patch`. It matches `^Impact: (major|minor|patch)$`. There is no default. A blank line
follows.

Who writes the line:

- For a spec, the session of the spec creates the fragment with this line when it creates the spec
  branch. The level comes from the line "Release impact" of the spec. The tickets only add
  entries. The session of the spec checks the level before it opens the spec PR.
- For a spec that Sandcastle builds, the session that prepares the build creates the fragment with
  this line, in the same way.
- For a small change and for the fix of a finding, the session of the change writes the line.
- For a confidential security fix, the session that writes the fix writes the line.

## Levels

| Level | Raises | When | Examples |
| --- | --- | --- | --- |
| major | X | The end user must do something, or something that worked stops. | A command or an MCP tool is removed or renamed. The files of a book change their form. A `BEANCOUNT_*` variable changes its meaning. A new program is necessary on the computer of the end user. |
| minor | Y | The end user gets something new, or sees a different behaviour. Nothing breaks. | A new page, command, tool or import format. A changed table or chart. |
| patch | Z | A repair, or a change that the end user cannot see. | A bug fix. A text correction. A refactoring in `plugin/`. |

- One release raises exactly one number of `X.Y.Z`. When a release takes several fragments, the
  highest level counts, one time. Example: minor and patch on 0.5.1 give 0.6.0.
- Before 1.0.0, a major change raises Y, not X. At least one entry of its fragment starts with
  "Breaking:". The release stops when no entry does.
- A security fix has at least the level patch.
- Nothing checks that a level is true. The developer sees the level in the PR.

[`tools/release.py`](../tools/release.py) calculates the version from the levels. Its docstring
tells each mode and each case in which it stops.

## Entries

After the line `Impact:` and the blank line, the groups follow. Use only the groups `### Added`,
`### Changed`, `### Removed`, `### Fixed`, in this order, each at most once. Each entry is a
bullet line. A long entry continues on lines with two leading spaces. Do not write
`## Unreleased` or a version heading.

- Write what the end user gets. No entry starts with "For developers:".
- A change that the end user cannot see has this one entry under `### Changed`:
  "Changes inside the plugin. Nothing that you see is different."
- The entry of a security fix tells the effect for the end user, not the way of an attack.

In the section of a version, the entries of the fragments with a number come first, in rising
order of the numbers. The entries of the advisory fragments follow, in the order of their names.

The template for the groups. Write each link as seen from `docs/changelog.md`.

```
### Added

- <What the end user can do now.> See [`<item>`](reference/<page>.md#<anchor>).

### Changed

- <What works differently now, and what the end user must do, if anything.>

### Removed

- <What is gone, and what to use instead.>

### Fixed

- <What was wrong and is correct now.>
```

`tests/test_changelog_fragments.py` checks the format: the name, the line `Impact:`, the groups
and the entries.

## Examples

A repair:

```
Impact: patch

### Fixed

- The page "Jahresbericht" shows the month "Jänner" again.
```

A change that the end user cannot see:

```
Impact: patch

### Changed

- Changes inside the plugin. Nothing that you see is different.
```

A change that breaks something, before 1.0.0:

```
Impact: major

### Removed

- Breaking: the command `/beancount:example` is gone. Use `/beancount:report`.
```
