# ADR 0591: /implement-spec or Sandcastle builds a spec

Status: accepted, 2026-12-30. Changes decision 1 of [ADR 0515](0515-skills-and-sandcastle.md).
Ticket [#591](https://github.com/stackread/beancount-plugin/issues/591).

## Context

The author has two ways to build all tickets of a spec: the skill `/implement-spec` and the program
Sandcastle. The developer decided on 2026-12-28 to use both. ADR 0515 named only Sandcastle.

## Decision

1. `/implement-spec` builds a spec in the session where the developer starts it, in the cloud or on a
   computer. The session stays open.
2. Sandcastle builds a spec on a Mac. Each ticket has its own sandbox and its own review.
3. `/implement` builds a small change without a spec.
4. The skill `implement-spec` stays unchanged. The rules of this repository for it are in
   [`AGENTS.md`](../../AGENTS.md#build-a-spec-with-implement-spec).
5. A cloud session can start Sandcastle through GitHub: it writes the build into the spec, and a local
   session that looks every 10 minutes starts it
   ([steps](../README.md#start-the-build-from-a-cloud-session)).
6. The session of the spec repairs only critical problems after a build, without the developer. Each other
   problem is a finding ([rules](../../AGENTS.md#repairs-after-a-build)). Spec #515 had left the levels of
   findings out.

## Considered Options

- **Only Sandcastle.** Not selected: it needs a Mac and a start in the Terminal.
- **Only `/implement-spec`.** Not selected: it stops when the session closes, and its agents have no own sandbox.
- **Remote Control for the start on the Mac.** Not selected: the cloud session would get access to the Mac.
  GitHub is enough for the signal.
- **An own command that starts Sandcastle.** Not selected: it is one more own part to maintain.

## Consequences

- A spec can be built in a cloud session.
- `/implement-spec` and the start from a cloud session have not run in this repository yet.
