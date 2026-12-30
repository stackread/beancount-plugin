# macOS runs in the CI only for a release

GitHub often cancels a macOS job, because no hosted runner takes it, and a red cross without a meaning hides a real
failure. So the macOS jobs run only for a release and for a run that a person or an agent starts by hand. A release must pass on
macOS, because end users install it there.

## Considered Options

- macOS for each run, and later only for `main` and pull requests to `main`: we did both, and dropped them because of the
  cancelled jobs and of tests that ran out of time on macOS.
- No macOS run: a problem that only macOS shows then reaches the end user first.
