// A spec with two released tickets on a fake GitHub, for the tests of the start and of the steps.

import { rmSync } from 'node:fs';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import type { Issue } from '../src/github.mts';
import { ticketBranchName } from '../src/names.mts';
import { planTickets } from '../src/select-ticket.mts';
import { startBuild } from '../src/start.mts';
import { StateFile } from '../src/state-file.mts';
import { finishTicket, startTicket } from '../src/ticket-steps.mts';
import { FakeGit } from './fakes/fake-git.mts';
import { FakeGitHub } from './fakes/fake-github.mts';
import { temporaryFolder } from './temporary-repository.mts';

export const SPEC = 10;
export const SPEC_BRANCH = 'spec/10-a-new-page';
export const DEVELOPER = 'dev';

export function specBody(impact = 'minor'): string {
  return `## Classification\n\n- Release impact: ${impact}. A reason.\n\n## Tickets\n\n- Build: Sandcastle\n`;
}

export function createWorld(test: TestContext, impact = 'minor') {
  const github = new FakeGitHub();
  const git = new FakeGit();
  const folder = temporaryFolder(test);
  github.add({ number: SPEC, title: 'Spec: A new page', body: specBody(impact), labels: ['spec'] });
  const released = { labels: ['ticket', 'ready-for-agent'], status: 'Todo' };
  github.add({ number: 11, title: 'First', body: '## Blocked by\n\n- none\n', ...released }, SPEC);
  github.add({ number: 12, title: 'Second', body: '## Blocked by\n\n- #11: its code\n', ...released }, SPEC);
  github.blockers.set(12, [11]);
  const dependencies = { git, github, folder, developer: DEVELOPER };
  return {
    ...dependencies,
    start: () => startBuild(github.issue(SPEC), dependencies),
    /** The state file as the next start reads it. */
    saved: () => StateFile.open(folder, SPEC)!,
    loseState: () => rmSync(join(folder, `state-${SPEC}.json`)),
    /** The label and the status of a ticket, for example "ready-for-agent, Todo". */
    show: (number: number) => {
      const { labels, status } = github.issue(number);
      return `${labels.filter((label) => label !== 'ticket').join('+') || 'none'}, ${status}`;
    },
  };
}

export type World = ReturnType<typeof createWorld>;

/** Builds a ticket as far as an open pull request with a commit that passed the gates. */
export async function openTicket({ git, github }: World, state: StateFile, ticket: Issue, passed = true) {
  await startTicket(github, state, ticket.number);
  const branch = ticketBranchName(ticket.number, ticket.title, state.state.round);
  // Sandcastle would continue on a rest of an earlier build.
  if (git.branches.includes(branch) || github.branches.has(branch)) throw new Error(`${branch} exists`);
  git.branches.push(branch);
  git.onWrite(`local ${branch}`);
  const headSha = github.commit(branch, { [`${ticket.number}.txt`]: `round ${state.state.round}` });
  github.onWrite(`push ${branch}`);
  if (passed) state.changeTicket(ticket.number, { passedSha: headSha });
  const number = await github.openPullRequest({ title: 'x', body: 'x', head: branch, base: SPEC_BRANCH });
  return { number, state: 'open' as const, head: branch, headSha, mergeSha: null };
}

/** The loop of the main file with a builder that always succeeds. */
export async function buildAll(world: World): Promise<void> {
  const { state } = await world.start();
  for (;;) {
    const plans = await planTickets(SPEC, world.github, state.state.owners);
    const next = plans.find(({ waits }) => waits === null)?.ticket;
    if (!next) return;
    await finishTicket(world, state, next, await openTicket(world, state, next));
  }
}
