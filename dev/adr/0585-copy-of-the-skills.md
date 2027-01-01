# The skills are a copy in the repository

`.claude/skills/` holds an unchanged copy of the skills of Matt Pocock, so each clone and each cloud session has them. An
update is a commit that the developer sees. Three skills are our own. `write-user-docs` and `write-dev-docs` exist because
the two groups of readers need different styles. `review-spec` exists because the author takes no new skills. The author closed
two proposals for such a review: [mattpocock/skills#633](https://github.com/mattpocock/skills/issues/633) and
[#1051](https://github.com/mattpocock/skills/issues/1051).

## Considered Options

- The plugin of the author: we did this, and dropped it. Each person must install it, and an agent without it works with other
  steps.
- A copy with our own changes: we did this in the workflow `develop`, and dropped it. An update then needs a merge by hand.
- One writing skill for both groups of readers: we had it, and it had one style for both.
- A review of each spec as a duty in `AGENTS.md`: we had it, and dropped it. A small spec cost the same review as a large one,
  and each session loaded the full task.
- `/grilling` over the finished spec: it asks the developer many questions. In the same session, it also keeps the assumptions
  of that session.
