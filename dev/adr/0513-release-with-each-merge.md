# Each merge with a changelog fragment gets a release

Changes and repairs waited on `main` until the developer started a release: release 0.4.0 held 26 specs. Now the level in
the fragment sets the version, and the release follows the merge directly. While a release is open, only its
release pull request, a repair of it or a security advisory merges into `main`.

## Considered Options

- A release only on request of the developer: we did this, and dropped it because the end user waited.
- A branch as the source of the marketplace: postponed (#529). In the trial of 2026-12-28, an update arrived in the
  terminal but not in the Claude desktop app.
- A tag as the source: the release commit names the tag before the tag exists.
