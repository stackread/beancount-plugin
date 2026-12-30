# The skills are a copy in the repository

`.claude/skills/` holds an unchanged copy of the skills of Matt Pocock, so each clone and each cloud session has them. An
update is a commit that the developer sees. Two skills are our own: `write-user-docs` and `write-dev-docs`, because the two
groups of readers need different styles.

## Considered Options

- The plugin of the author: we did this, and dropped it. Each person must install it, and an agent without it works with other
  steps.
- A copy with our own changes: we did this in the workflow `develop`, and dropped it. An update then needs a merge by hand.
- One writing skill for both groups of readers: we had it, and it had one style for both.
