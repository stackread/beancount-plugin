# The UI source is outside the plugin, and the built page is in git

An installation copies only `plugin/` from git, without a build step, and the end user has no Node.js. So the source is in
`ui/`, and the built page is in `plugin/`. Only the release commits the built page, because a build in each ticket makes
the repository larger and gives merge conflicts.

## Considered Options

- A package for the UI: no other project uses it, and it needs its own registry, version and release.
- A second repository: a change of a tool and its page then needs two pull requests.
- A build at the installation or at the first start: the end user has no Node.js.
