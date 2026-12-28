// Decides which ticket the main file builds next (decisions Q3 and F19 of spec #514).

import type { GitHub, Issue } from './github.mts';
import { blockersOf, namesOtherRepository } from './issue-text.mts';
import { Refusal } from './refusal.mts';
import type { State } from './state-file.mts';
import { BLOCKED, READY } from './ticket-steps.mts';

export interface TicketPlan {
  readonly ticket: Issue;
  /** Each blocker with its state, for example "#12 (In review)". */
  readonly blockers: readonly string[];
  /** Null: the main file can build the ticket. Otherwise: why not. */
  readonly waits: string | null;
}

export const isReady = (issue: Issue) => issue.labels.includes(READY) && !issue.labels.includes(BLOCKED);

/**
 * The open tickets of a spec, in the order of GitHub. The first one without `waits` is the next.
 * It stops when a released ticket names other blockers in its text than in GitHub.
 */
export async function planTickets(spec: number, github: GitHub, owners: State['owners']): Promise<TicketPlan[]> {
  const tickets = await github.readSubIssues(spec);
  const known = new Map<number, Issue | null>(tickets.map((ticket) => [ticket.number, ticket]));
  const plans: TicketPlan[] = [];
  for (const ticket of tickets.filter(({ state }) => state === 'open')) {
    const numbers = await readBlockers(ticket, github, known);
    const owner = owners[ticket.number];
    // The order of class 3 is newer than "Blocked by". A ticket that waits for this one does not
    // block it, or both would wait forever.
    const wanted = new Set(numbers.filter((number) => owners[number] !== ticket.number));
    if (owner !== undefined) wanted.add(owner);
    const open: number[] = [];
    const blockers: string[] = [];
    for (const number of new Set([...numbers, ...wanted])) {
      if (!known.has(number)) known.set(number, await github.readIssue(number));
      const issue = known.get(number) ?? null;
      if (wanted.has(number) && !isFinished(issue)) open.push(number);
      blockers.push(`#${number} (${describe(issue)}${number === owner ? ', owner' : ''})`);
    }
    plans.push({ ticket, blockers, waits: reasonToWait(ticket, open) });
  }
  return plans;
}

async function readBlockers(ticket: Issue, github: GitHub, known: Map<number, Issue | null>): Promise<number[]> {
  const inText = blockersOf(ticket.body);
  const inGitHub = await github.readBlockers(ticket.number);
  for (const issue of inGitHub) if (!known.has(issue.number)) known.set(issue.number, issue);
  const numbers = inGitHub.map(({ number }) => number);
  if (isReady(ticket)) {
    if (namesOtherRepository(ticket.body)) {
      throw new Refusal(
        `Ticket #${ticket.number} names an issue with its repository or its address in "Blocked by". Write only "#<n>".`,
      );
    }
    const list = (values: number[]) => [...values].sort((a, b) => a - b).map((n) => `#${n}`).join(', ') || 'none';
    if (list(inText) !== list(numbers)) {
      throw new Refusal(
        `The blockers of ticket #${ticket.number} differ. The section "Blocked by": ${list(inText)}. ` +
          `The dependencies on GitHub: ${list(numbers)}. Make them equal.`,
      );
    }
  }
  return [...new Set([...inText, ...numbers])];
}

const isFinished = (issue: Issue | null) => issue?.state === 'closed' || issue?.status === 'In review';

function describe(issue: Issue | null): string {
  if (issue === null) return 'not found';
  return issue.state === 'closed' ? 'closed' : (issue.status ?? 'open');
}

function reasonToWait(ticket: Issue, open: number[]): string | null {
  if (ticket.labels.includes(BLOCKED)) return `it has the label "${BLOCKED}"`;
  if (!ticket.labels.includes(READY)) {
    return ticket.status === 'In review' ? 'it is in the spec branch' : `it has no label "${READY}"`;
  }
  return open.length > 0 ? `it waits for ${open.map((n) => `#${n}`).join(', ')}` : null;
}
