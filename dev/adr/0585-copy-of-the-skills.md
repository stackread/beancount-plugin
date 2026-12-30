# ADR 0585: A copy of the mattpocock skills in the repository

Status: accepted, 2026-12-30. Changes decision 2 of [ADR 0515](0515-skills-and-sandcastle.md).
[ADR 0598](0598-two-writing-skills.md) changes decisions 1 to 3.
Ticket [#585](https://github.com/stackread/beancount-plugin/issues/585).

## Context

ADR 0515 took the skills from the plugin `mattpocock-skills` in the account of the developer. A person who
clones the repository then has no skills, and nothing tells them that they need a plugin. A repository can
turn a plugin on in `.claude/settings.json`, but this does not download it. A cloud session does not add
the marketplaces that a repository names.

## Decision

1. `.claude/skills/` holds the 27 skills of the plugin, unchanged.
2. The author's tool `skills` makes and updates the copy. `skills-lock.json` names the source and the
   commit of each skill. Nobody edits a skill by hand.
3. Own decisions stay in the places of ADR 0515: `AGENTS.md`, `docs/agents/` and `.sandcastle/`.
4. The copy applies also when the plugin is installed.

## Considered Options

- **Only the plugin, with a text about the set-up.** Not selected: each person must install it, and an
  agent without it works with other steps.
- **The setting `enabledPlugins` in `.claude/settings.json`.** Not selected: it does not install the plugin.
- **A copy with own changes, as in the workflow `develop`.** Not selected: an update then needs a merge by
  hand. ADR 0515 dropped this way.

## Consequences

- An update of the skills is a commit in this repository, and the developer sees its diff. It does not come
  by itself.
- A session with the plugin shows each skill two times, until the developer turns the plugin off.
- The agents of Sandcastle find the skills in the clone too.
- ADR 0336 rejected a plugin for this reason before.
