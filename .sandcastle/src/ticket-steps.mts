// The changes of the label and the status of a ticket: the table "Labels and status of a ticket" of
// spec #514. One function for each row that the main file sets. Each one can run again after a kill.

import { GitHubError, type GitHub, type Issue, type PullRequest, type Status } from './github.mts';
import { safeText } from './safe-text.mts';
import type { StateFile } from './state-file.mts';

export const READY = 'ready-for-agent';
export const BLOCKED = 'blocked-for-agent';

const TITLE_LIMIT = 200;

/** An agent starts to build the ticket: "In progress". The label stays. No commit passed yet. */
export function startTicket(github: GitHub, state: StateFile, ticket: number): Promise<void> {
  return state.runStep(ticket, 'build', { passedSha: null }, () => setStatus(github, ticket, 'In progress'));
}

/**
 * The ticket is in the spec branch: "In review", without a label. With an open pull request, the
 * function first merges it, only with the commit that passed the gates.
 */
export function finishTicket(github: GitHub, state: StateFile, ticket: Issue, open?: PullRequest): Promise<void> {
  return state.runStep(ticket.number, 'merge', {}, async () => {
    if (open) {
      const passed = state.ticket(ticket.number).passedSha;
      if (passed === null || passed !== open.headSha) {
        throw new GitHubError(`Pull request #${open.number} has a commit that did not pass the gates.`);
      }
      const title = safeText(`${ticket.title} (#${ticket.number})`, TITLE_LIMIT);
      const message = `Ticket #${ticket.number} of spec #${state.state.spec}, round ${state.state.round}.`;
      await github.squashMerge(open.number, passed, title, message);
    }
    await setStatus(github, ticket.number, 'In review');
    await github.removeLabel(ticket.number, READY);
  });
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
