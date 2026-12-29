// The changes of the label and the status of a ticket: the table "Labels and status of a ticket" of
// spec #514. One function for each row that the main file sets. Each one can run again after a kill.

import type { Git } from './git.mts';
import { GitHubError, type GitHub, type Issue, type PullRequest, type Status } from './github.mts';
import { Refusal } from './refusal.mts';
import { safeTitle } from './safe-text.mts';
import type { StateFile } from './state-file.mts';

export const READY = 'ready-for-agent';
export const BLOCKED = 'blocked-for-agent';

export interface FinishDependencies {
  readonly git: Pick<Git, 'workBranches' | 'deleteWorkBranch'>;
  readonly github: GitHub;
  /** The login of the developer: the author of each squash commit. */
  readonly developer: string;
}

/** The title of a ticket for its pull request and its commit. */
export const titleOf = (ticket: Issue) => safeTitle(ticket.title, `Ticket #${ticket.number}`);

/** An agent starts to build the ticket: "In progress". The label stays. No commit passed yet. */
export function startTicket(github: GitHub, state: StateFile, ticket: number): Promise<void> {
  return state.runStep(ticket, 'build', { passedSha: null }, () => setStatus(github, ticket, 'In progress'));
}

/**
 * Brings the pull request of the ticket to its end: "In review", without a label. The function merges
 * an open pull request, only with the commit that passed the gates. It checks the commit of each merge
 * and deletes the work branch. The status comes last: until then, a new start calls this function again.
 */
export function finishTicket(
  { git, github, developer }: FinishDependencies,
  state: StateFile,
  ticket: Issue,
  pullRequest: PullRequest,
): Promise<void> {
  const { number, head, headSha } = pullRequest;
  return state.runStep(ticket.number, 'merge', {}, async () => {
    let sha = pullRequest.mergeSha;
    if (pullRequest.state === 'open') {
      if (state.ticket(ticket.number).passedSha !== headSha) {
        throw new GitHubError(`Pull request #${number} has a commit that did not pass the gates.`);
      }
      const message = `Ticket #${ticket.number} of spec #${state.state.spec}, round ${state.state.round}.`;
      sha = await github.squashMerge(number, headSha, `${titleOf(ticket)} (#${number})`, message);
    }
    if (sha === null) throw new GitHubError(`GitHub shows no commit for the merge of pull request #${number}.`);
    await checkMergeCommit(github, sha, developer);
    // GitHub can delete the branch by itself after the merge.
    await github.deleteBranch(head);
    if ((await git.workBranches(head)).includes(head)) await git.deleteWorkBranch(head);
    await setStatus(github, ticket.number, 'In review');
    await github.removeLabel(ticket.number, READY);
  });
}

/** Stops when the commit on the spec branch breaks a rule for the commits of main (Q13, Q14). */
async function checkMergeCommit(github: GitHub, sha: string, developer: string): Promise<void> {
  const { verified, author, message } = await github.readCommit(sha);
  const problems: string[] = [];
  if (!verified) problems.push('GitHub did not verify it');
  if (author !== developer) problems.push(`its author is "${author}", not "${developer}"`);
  if (/claude|^co-authored-by:/im.test(message)) problems.push('its message has a line of an agent');
  if (problems.length > 0) throw new Refusal(`The commit ${sha} on the spec branch is wrong: ${problems.join(', ')}.`);
}

/** The CI sent the ticket back: "Todo", with the label `ready-for-agent`. */
export function sendTicketBack(github: GitHub, state: StateFile, ticket: number): Promise<void> {
  return state.runStep(ticket, 'send-back', {}, async () => {
    await setStatus(github, ticket, 'Todo');
    await github.addLabel(ticket, READY);
  });
}

/**
 * A finding of class 1 stops the ticket: "Todo", with the label `blocked-for-agent`. At no time, the
 * ticket has both labels. `failure` is the key of the counter that the answer of the developer
 * resets, or null.
 */
export function stopTicket(github: GitHub, state: StateFile, ticket: number, failure: string | null): Promise<void> {
  return state.runStep(ticket, 'stop', { stoppedBy: failure }, async () => {
    await github.removeLabel(ticket, READY);
    await setStatus(github, ticket, 'Todo');
    await github.addLabel(ticket, BLOCKED);
  });
}

/** Sets a status and reads it back. A different value is an error. */
async function setStatus(github: GitHub, number: number, status: Status): Promise<void> {
  const before = await github.readIssue(number);
  // Each of these statuses opens a closed issue. Only the developer opens one.
  if (before?.state !== 'open') throw new GitHubError(`Ticket #${number} is not open. Its status stays.`);
  if (before.status === status) return;
  await github.setStatus(number, status);
  const found = (await github.readIssue(number))?.status ?? 'none';
  if (found !== status) {
    throw new GitHubError(`The status of ticket #${number} is "${found}" after a change to "${status}".`);
  }
}
