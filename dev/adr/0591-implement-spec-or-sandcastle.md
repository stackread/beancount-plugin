# ADR 0591: /implement-spec or Sandcastle builds a spec

Status: accepted, 2026-12-30. Changes decision 1 of [ADR 0515](0515-skills-and-sandcastle.md).
Ticket [#591](https://github.com/stackread/beancount-plugin/issues/591).

## Context

The author has two ways to build all tickets of a spec: the skill `/implement-spec` and the program
Sandcastle. The developer decided on 2026-12-28 to use both. ADR 0515 named only Sandcastle.

## Decision

1. `/implement-spec` builds a spec that the developer starts by hand. The session stays open.
2. Sandcastle builds a spec that runs without the developer. It needs a Mac.
3. `/implement` builds a small change without a spec.
4. The skill `implement-spec` stays unchanged. The rules of this repository for it are in
   [`AGENTS.md`](../../AGENTS.md#build-a-spec-with-implement-spec).

## Considered Options

- **Only Sandcastle.** Not selected: it needs a Mac and a start in the Terminal.
- **Only `/implement-spec`.** Not selected: it stops when the session closes, and its agents have no own sandbox.
- **An own command that starts Sandcastle.** Not selected: it is one more own part to maintain.

## Consequences

- A spec can be built in a cloud session.
- `/implement-spec` has not run in this repository yet.
