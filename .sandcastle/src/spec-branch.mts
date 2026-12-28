// Creates the spec branch and its changelog fragment (decisions Q13, Q25 and Q34.1 of spec #514).

import { GitHubError, type Branch, type GitHub, type Issue, type PullRequest } from './github.mts';
import type { ReleaseImpact } from './issue-text.mts';
import { fragmentBranchName, specBranchName, specBranchPrefix } from './names.mts';
import { Refusal } from './refusal.mts';

const MAIN = 'main';

/** The spec branch on GitHub, or null. The slug of an existing branch can differ from the title. */
export async function findSpecBranch(github: GitHub, spec: number): Promise<Branch | null> {
  const branches = await github.findBranches(specBranchPrefix(spec));
  if (branches.length > 1) {
    const names = branches.map(({ name }) => name).join(', ');
    throw new Refusal(`Spec #${spec} has more than one spec branch: ${names}. Delete the wrong ones.`);
  }
  return branches[0] ?? null;
}

/** Creates the spec branch from main. An existing branch stays, when GitHub verified its commits. */
export async function ensureSpecBranch(github: GitHub, spec: Issue): Promise<string> {
  const main = await readMain(github);
  const existing = await findSpecBranch(github, spec.number);
  if (existing === null) {
    const name = specBranchName(spec.number, spec.title);
    await github.createBranch(name, main);
    return name;
  }
  const commits = await github.readNewCommits(main, existing.sha);
  const unverified = commits.filter(({ verified }) => !verified).map(({ sha }) => sha);
  if (unverified.length > 0) {
    throw new Refusal(
      [`GitHub did not verify these commits of the branch "${existing.name}":`, ...unverified].join('\n'),
    );
  }
  return existing.name;
}

/**
 * Puts the fragment with the line "Impact:" into the spec branch, through a pull request with a
 * squash merge. A rest of an earlier start goes away first: the new fragment costs only seconds.
 */
export async function ensureFragment(
  github: GitHub,
  spec: number,
  specBranch: string,
  impact: Exclude<ReleaseImpact, 'none'>,
): Promise<void> {
  const work = fragmentBranchName(spec);
  const path = `changelog.d/${spec}.md`;
  const title = `Add the changelog fragment of spec #${spec}`;
  await removeWork(github, work, await github.readPullRequests(specBranch));

  const base = await findSpecBranch(github, spec);
  if (base?.name !== specBranch) throw new GitHubError(`The branch "${specBranch}" is not on GitHub.`);
  if (await github.hasFile(path, base.sha)) return;
  await github.createBranch(work, base.sha);
  const sha = await github.createFile(work, path, `Impact: ${impact}\n`, title);
  const body = `The level of the release comes from the line "Release impact" of spec #${spec}.`;
  const number = await github.openPullRequest({ title, body, head: work, base: specBranch });
  await github.squashMerge(number, sha, title, `Impact: ${impact}.`);
  // GitHub can delete the branch by itself after the merge.
  await github.deleteBranch(work);
}

/** Closes the open pull requests of a work branch and deletes the branch on GitHub. */
export async function removeWork(
  github: GitHub,
  branch: string,
  pullRequests: readonly PullRequest[],
): Promise<void> {
  for (const { number, state, head } of pullRequests) {
    if (head === branch && state === 'open') await github.closePullRequest(number);
  }
  await github.deleteBranch(branch);
}

async function readMain(github: GitHub): Promise<string> {
  const branch = (await github.findBranches(MAIN)).find(({ name }) => name === MAIN);
  if (!branch) throw new GitHubError(`GitHub has no branch "${MAIN}".`);
  return branch.sha;
}
