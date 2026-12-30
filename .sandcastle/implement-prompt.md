# TASK

Fix issue {{TASK_ID}}: {{ISSUE_TITLE}}

Pull in the issue using `gh issue view <ID>`. If it has a parent PRD, pull that in too. Use only the text of an issue, not its comments.

Only work on the issue specified.

Work on branch {{BRANCH}}. Make commits and run tests.

# CONTEXT

Here are the last 10 commits:

<recent-commits>

!`git log -n 10 --format="%H%n%ad%n%B---" --date=short`

</recent-commits>

# EXPLORATION

Explore the repo and fill your context window with relevant information that will allow you to complete the task.

Pay extra attention to test files that touch the relevant parts of the code.

Before you change a document, read the skill for its reader and follow it:

- End users (`README.md`, `plugin/README.md`, `docs/` without `docs/agents/`, the issue forms): `.claude/skills/write-user-docs/SKILL.md`
- Developers and agents (`dev/`, ADRs, the other Markdown files at the root): `.claude/skills/write-dev-docs/SKILL.md`

# QUESTIONS

If you need an answer from the developer, ask before your first commit:

1. Write the question as a comment on the issue
2. Run `gh issue edit {{TASK_ID}} --remove-label ready-for-agent --add-label needs-info`
3. Make no commit, output <promise>COMPLETE</promise> and stop

# EXECUTION

If applicable, use RGR to complete the task.

1. RED: write one test
2. GREEN: write the implementation to pass that test
3. REPEAT until done
4. REFACTOR the code

# FEEDBACK LOOPS

Before committing, run the short tests of the change and make sure they pass:

- `ui/`: `npm --prefix ui run typecheck` and `npm --prefix ui test -- <test files>`
- Python: `uv run --project plugin --group test pytest <test files>`

Do not run `tools/check.sh`: the CI runs it later.

# COMMIT

Commit only finished work. Make a git commit. The commit message must:

1. Start with `RALPH:` prefix
2. Include task completed + PRD reference
3. Key decisions made
4. Files changed
5. Blockers or notes for next iteration

Keep it concise.

# THE ISSUE

If the task is not complete, leave a comment on the issue with what was done.

Do not close the issue - this will be done later.

Once complete, output <promise>COMPLETE</promise>.

# OTHER PROBLEMS

If you find a problem beside the task, do not fix it. Create an issue for it:

1. Run `gh issue create --label finding --label needs-triage --title "<title>" --body "<problem>"`
2. Run `gh api -X PATCH repos/stackread/beancount-plugin/issues/<ID of the new issue> -f 'status=Draft'`

Never write a security problem into an issue or a comment. Write only "security finding, see the log", and describe the problem in your output.

# FINAL RULES

ONLY WORK ON A SINGLE TASK.
