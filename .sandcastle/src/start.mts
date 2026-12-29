// The start of a build. The main file can stop at each point, so a start first compares GitHub with
// the state file: the table "State at the start" of spec #514.

import type { Git } from './git.mts';
import type { GitHub, Issue, PullRequest } from './github.mts';
import { machineRoundOf, releaseImpactOf } from './issue-text.mts';
import { readTicketBranch, ticketBranchPrefix } from './names.mts';
import { Refusal } from './refusal.mts';
import { isReady } from './select-ticket.mts';
import { ensureFragment, ensureSpecBranch, findSpecBranch, removeWork } from './spec-branch.mts';
import { StateFile } from './state-file.mts';
import { BLOCKED, finishTicket, READY, sendTicketBack, stopTicket } from './ticket-steps.mts';

export interface StartDependencies {
  readonly git: Git;
  readonly github: GitHub;
  /** The folder of the state file and of the result file. */
  readonly folder: string;
  /** The login of the developer: the author of the machine comments and of the squash commits. */
  readonly developer: string;
}

export interface Start {
  readonly state: StateFile;
  readonly specBranch: string;
}

/** Makes the spec branch, the fragment, the labels and the state file ready for the next ticket. */
export async function startBuild(spec: Issue, dependencies: StartDependencies): Promise<Start> {
  const { github, folder } = dependencies;
  const impact = releaseImpactOf(spec.body);
  if (impact === null) {
    throw new Refusal(
      `Spec #${spec.number} needs one line "Release impact: none", "patch", "minor" or "major" in its section "Classification".`,
    );
  }
  const state = StateFile.open(folder, spec.number) ?? (await recoverState(spec, dependencies));
  const specBranch = await state.runStartStep('spec-branch', () => ensureSpecBranch(github, spec));
  if (impact !== 'none') {
    await state.runStartStep('fragment', () => ensureFragment(github, spec.number, specBranch, impact));
  }
  await compareTickets(spec.number, specBranch, state, dependencies);
  return { state, specBranch };
}

/**
 * Creates a lost state file again. The round is the one of the newest machine comment, or a higher
 * one that a branch or a pull request of a ticket shows. A ticket with a comment of this round was
 * sent back after its merge.
 */
async function recoverState(spec: Issue, { git, github, folder, developer }: StartDependencies): Promise<StateFile> {
  const branch = await findSpecBranch(github, spec.number);
  if (branch === null) return StateFile.create(folder, spec.number, 1);
  const tickets = await github.readSubIssues(spec.number);
  const names = (await github.readPullRequests(branch.name)).map(({ head }) => head);
  for (const { number } of tickets) {
    const prefix = ticketBranchPrefix(number);
    names.push(...(await github.findBranches(prefix)).map(({ name }) => name), ...(await git.workBranches(prefix)));
  }
  const rounds = names.map((name) => readTicketBranch(name)?.round ?? 1);
  const findings: { number: number; round: number; createdAt: string }[] = [];
  if (await github.hasOpenPullRequest(branch.name, 'main')) {
    for (const { number } of [spec, ...tickets]) {
      for (const { author, body, createdAt } of await github.readComments(number)) {
        const round = author === developer ? machineRoundOf(body) : null;
        if (round !== null) findings.push({ number, round, createdAt });
      }
    }
  }
  const newest = findings.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1);
  const round = Math.max(1, newest?.round ?? 1, ...rounds);
  const state = StateFile.create(folder, spec.number, round);
  for (const found of findings) {
    if (found.round === round && found.number !== spec.number) {
      state.changeTicket(found.number, { round, step: 'send-back', done: true });
    }
  }
  return state;
}

async function compareTickets(
  spec: number,
  specBranch: string,
  state: StateFile,
  dependencies: StartDependencies,
): Promise<void> {
  const { git, github } = dependencies;
  const pullRequests = await github.readPullRequests(specBranch);
  const rebuild: Issue[] = [];
  const sentBack: number[] = [];
  for (const ticket of await github.readSubIssues(spec)) {
    if (ticket.state !== 'open') continue;
    const { number } = ticket;
    const last = state.ticket(number);
    if (ticket.labels.includes(BLOCKED)) {
      // The label is the last change of a stop. So the stop is complete, also after a kill.
      if (last.step === 'stop' && !last.done) state.changeTicket(number, { done: true });
      continue;
    }
    // "Todo" with the label `ready-for-agent`: the developer answered before this start.
    const answered = isReady(ticket) && ticket.status === 'Todo';
    if (last.step === 'stop' && !last.done && !answered) {
      await stopTicket(github, state, number, last.stoppedBy);
      continue;
    }
    const sendBackAgain = last.step === 'send-back' && !last.done;
    if (sendBackAgain) await sendTicketBack(github, state, number);
    const ready = sendBackAgain || isReady(ticket);
    if (ready && last.step === 'stop') resetAfterAnswer(state, number);

    const ofRound = pullRequests.filter(({ head }) => isWorkOf(head, number) && readTicketBranch(head)?.round === state.state.round);
    const merged = ofRound.find(({ state: found }) => found === 'merged');
    if (merged) {
      if (!sendBackAgain && isInterruptedMerge(ticket, state)) await finishTicket(dependencies, state, ticket, merged);
      else if (ready) {
        sentBack.push(number);
        rebuild.push(ticket);
      }
      continue;
    }
    if (!ready) continue;
    if (last.step === 'merge' && last.done) {
      // A person sent back a ticket that an earlier round merged. This is a new pass too.
      sentBack.push(number);
      rebuild.push(ticket);
      continue;
    }
    const passed = ofRound.find((pullRequest) => hasPassed(pullRequest, state, number));
    if (passed) await finishTicket(dependencies, state, ticket, passed);
    else rebuild.push(ticket);
  }
  // A new round, because the branch of this round can have a merged pull request.
  // The same write forgets the merge, so that the next start does not count it again.
  if (sentBack.length > 0) {
    const forgotten = sentBack.map((number) => [number, { ...state.ticket(number), step: null, done: true }]);
    const tickets = { ...state.state.tickets, ...Object.fromEntries(forgotten) };
    state.change({ round: state.state.round + 1, tickets });
  }
  for (const { number } of rebuild) await removeTicketWork(number, state.state.round, pullRequests, git, github);
}

const isWorkOf = (branch: string, ticket: number) => readTicketBranch(branch)?.ticket === ticket;

/**
 * The pull request is merged. True: the main file stopped before it set the label and the status.
 * False: they are right, or a person sent the ticket back after the merge ("Todo").
 */
function isInterruptedMerge(ticket: Issue, state: StateFile): boolean {
  const last = state.ticket(ticket.number);
  if (last.round === state.state.round && (last.step === 'send-back' || (last.step === 'merge' && last.done))) {
    return false;
  }
  return ticket.status === 'In progress' || (ticket.status === 'In review' && ticket.labels.includes(READY));
}

/**
 * The developer answered a finding of class 1. Only this resets its counter and the tries. A commit
 * from before the answer does not count: the ticket is built again.
 */
function resetAfterAnswer(state: StateFile, ticket: number): void {
  const { stoppedBy } = state.ticket(ticket);
  const failures = Object.fromEntries(Object.entries(state.state.failures).filter(([key]) => key !== stoppedBy));
  const tickets = { ...state.state.tickets };
  tickets[ticket] = { ...state.ticket(ticket), step: null, done: true, tries: 0, passedSha: null, stoppedBy: null };
  state.change({ failures, tickets });
}

function hasPassed(pullRequest: PullRequest, state: StateFile, ticket: number): boolean {
  const { round, passedSha } = state.ticket(ticket);
  return pullRequest.state === 'open' && round === state.state.round && passedSha === pullRequest.headSha;
}

/** Deletes the work of a ticket up to this round, on GitHub and in the checkout. It is built again. */
async function removeTicketWork(
  ticket: number,
  round: number,
  pullRequests: readonly PullRequest[],
  git: Git,
  github: GitHub,
): Promise<void> {
  const prefix = ticketBranchPrefix(ticket);
  const isOld = (name: string) => isWorkOf(name, ticket) && readTicketBranch(name)!.round <= round;
  for (const { name } of await github.findBranches(prefix)) {
    if (isOld(name)) await removeWork(github, name, pullRequests);
  }
  for (const name of await git.workBranches(prefix)) {
    if (isOld(name)) await git.deleteWorkBranch(name);
  }
}
