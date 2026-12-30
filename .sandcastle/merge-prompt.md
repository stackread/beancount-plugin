# TASK

Merge the following branches into the current branch:

{{BRANCHES}}

For each branch:

1. Run `gh issue view <ID> --json labels --jq '.labels[].name'` for its issue. If `ready-for-agent` is not in the output, skip the branch and leave the issue open
2. Run `git merge <branch> --no-edit`
3. If there are merge conflicts, resolve them intelligently by reading both sides and choosing the correct resolution
4. Run the short tests of the change to verify everything works, and fix any failures before proceeding to the next branch. Do not run `tools/check.sh`: the CI runs it later
   - `ui/`: `npm --prefix ui run typecheck` and `npm --prefix ui test -- <test files>`
   - Python: `uv run --project plugin --group test pytest <test files>`

After all branches are merged, make a single commit summarizing the merge.

# CLOSE ISSUES

For each branch that was merged, close its issue using the following commands:

```
gh issue close <ID> --comment "Completed by Sandcastle"
gh issue edit <ID> --remove-label ready-for-agent
```

Here are all the issues:

{{ISSUES}}

Once you've merged everything you can, output <promise>COMPLETE</promise>.
