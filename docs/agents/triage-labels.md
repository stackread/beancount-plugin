# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

In this repo, a label of the first four rows says who acts next on a ticket. See **Statuses** in `docs/agents/issue-tracker.md`.

Four more labels of this repo are not triage roles:

| Label     | Meaning                                                                  |
| --------- | ------------------------------------------------------------------------ |
| `spec`    | A spec. It never has `ready-for-agent` (see `docs/agents/issue-tracker.md`) |
| `ticket`  | A ticket of a spec, or of a small change. `/to-tickets` sets it for a spec. It stays, also after the close |
| `roadmap` | A roadmap: the specs of one goal and the state of each. It is not a spec, and it never has `ready-for-agent` |
| `finding` | A problem beside the task. A new finding also has `needs-triage`. `/triage` removes only `needs-triage` |

Edit the "Label in our tracker" column to match whatever vocabulary you actually use.
