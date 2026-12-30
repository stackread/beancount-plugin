# Contributing

This file tells an outside developer how to propose a change and what happens then. The docs for
end users are on the [docs site](https://stackread.github.io/beancount-plugin/).

## Propose a change

1. Open an issue first. Use the form [Bug report](https://github.com/stackread/beancount-plugin/issues/new?template=bug.yml)
   or [Feature request](https://github.com/stackread/beancount-plugin/issues/new?template=feature.yml).
2. Wait for the triage. The maintainer reads the issue and decides if the change comes into the
   plugin.
3. Open a pull request only for an issue that the maintainer accepted. Name the issue in the pull
   request.

Do not open a pull request without an issue. The maintainer closes it.

A security weakness does not go into an issue. Read [`SECURITY.md`](SECURITY.md).

## What happens after the triage

The maintainer builds the change, or accepts your pull request for the issue. The steps are in
[Development workflow](dev/README.md#development-workflow).

## Set up

1. Clone the repository. The skills for the work with Claude Code come with it, in `.claude/skills/`. You
   install nothing for them.
2. Install the tools for the development ([Install for development](dev/README.md#install-for-development)).
3. Read how a change is planned and built ([Development workflow](dev/README.md#development-workflow)).

A large change is a spec. `/implement-spec` builds it in the session where a person starts it, or Sandcastle
builds it on a Mac, with a sandbox for each ticket. A small change uses `/implement`. The set-up of Sandcastle is in
[Set up](dev/README.md#set-up).

## Rules for each change

- Never commit real bank data: no names, IBANs, amounts or files from a real book. Use the demo
  data and the synthetic fixtures in `tests/fixtures/`.
- Run `tools/check.sh` before you open a pull request. The CI runs the same command
  ([Tests](dev/README.md#tests)).
- Follow the [design standard](dev/design-standard.md) and the
  [language standard](dev/language-standard.md).

## Conduct

Each person in issues and pull requests follows the [code of conduct](CODE_OF_CONDUCT.md).
