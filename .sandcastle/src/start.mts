// The start of a build. The main file can stop at each point, so a start first compares GitHub with
// the state file: the table "State at the start" of spec #514.

import { rmSync } from 'node:fs';
import { join } from 'node:path';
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
  /** The login of the developer. Only this login writes machine comments. */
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
  rmSync(join(folder, `result-${spec.number}.json`), { force: true });
  const state =
    StateFile.open(folder, spec.number) ?? StateFile.create(folder, spec.number, await findRound(spec, dependencies));
  const specBranch = await state.runStartStep('spec-branch', () => ensureSpecBranch(github, spec));
  if (impact !== 'none') {
    await state.runStartStep('fragment', () => ensureFragment(github, spec.number, specBranch, impact));
  }
  await compareTickets(spec.number, specBranch, state, dependencies);
  return { state, specBranch };
}

/**
 * The round without a state file. A machine comment is the finding of a round that ended, so the
 * build goes on with the round after it. A pull request of a ticket can show a higher round.
 */
async function findRound(spec: Issue, { github, developer }: StartDependencies): Promise<number> {
  const branch = await findSpecBranch(github, spec.number);
  if (branch === null) return 1;
  const rounds = (await github.readPullRequests(branch.name)).map(({ head }) => readTicketBranch(head)?.round ?? 1);
  if (await github.hasOpenPullRequest(branch.name, 'main')) {
    const comments = [];
    for (const { number } of [spec, ...(await github.readSubIssues(spec.number))]) {
      comments.push(...(await github.readComments(number)));
    }
    const newest = comments
      .filter(({ author }) => author === developer)
      .map(({ body, createdAt }) => ({ round: machineRoundOf(body), createdAt }))
      .filter(({ round }) => round !== null)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .at(-1);
    if (newest) rounds.push(newest.round! + 1);
  }
  return Math.max(1, ...rounds);
}

async function compareTickets(
  spec: number,
  specBranch: string,
  state: StateFile,
  { git, github }: StartDependencies,
): Promise<void> {
  const pullRequests = await github.readPullRequests(specBranch);
  const rebuild: Issue[] = [];
  let sentBackAfterMerge = false;
  for (const ticket of await github.readSubIssues(spec)) {
    if (ticket.state !== 'open' || ticket.labels.includes(BLOCKED)) continue;
    const { number } = ticket;
    const last = state.ticket(number);
    if (last.step === 'stop' && !last.done) {
      await stopTicket(github, state, number, last.stoppedBy);
      continue;
    }
    const sendBackAgain = last.step === 'send-back' && !last.done;
    if (sendBackAgain) await sendTicketBack(github, state, number);
    const ready = sendBackAgain || isReady(ticket);
    if (ready && last.step === 'stop') resetAfterAnswer(state, number);

    const ofRound = pullRequests.filter(({ head }) => isWorkOf(head, number, state.state.round));
    if (ofRound.some(({ state: found }) => found === 'merged')) {
      if (!sendBackAgain && isInterruptedMerge(ticket, state)) await finishTicket(github, state, ticket);
      else if (ready) {
        sentBackAfterMerge = true;
        rebuild.push(ticket);
      }
      continue;
    }
    if (!ready) continue;
    const passed = ofRound.find((pullRequest) => hasPassed(pullRequest, state, number));
    if (passed) await finishTicket(github, state, ticket, passed);
    else rebuild.push(ticket);
  }
  const removeRest = async () => {
    for (const { number } of rebuild) await removeTicketWork(number, state.state.round, pullRequests, git, github);
  };
  await removeRest();
  if (sentBackAfterMerge) {
    // The branch of this round has a merged pull request. A new build needs a new name.
    state.change({ round: state.state.round + 1 });
    await removeRest();
  }
}

const isWorkOf = (branch: string, ticket: number, round: number) => {
  const found = readTicketBranch(branch);
  return found?.ticket === ticket && found.round === round;
};

/**
 * The pull request is merged. True: the main file stopped before it set the label and the status.
 * False: they are right, or a person sent the ticket back after the merge ("Todo").
 */
function isInterruptedMerge(ticket: Issue, state: StateFile): boolean {
  const last = state.ticket(ticket.number);
  if (last.round === state.state.round && last.step === 'merge') return !last.done;
  return ticket.status === 'In progress' || (ticket.status === 'In review' && ticket.labels.includes(READY));
}

/** The developer answered a finding of class 1. Only this resets its counter and the tries. */
function resetAfterAnswer(state: StateFile, ticket: number): void {
  const { stoppedBy } = state.ticket(ticket);
  const failures = Object.fromEntries(Object.entries(state.state.failures).filter(([key]) => key !== stoppedBy));
  const tickets = { ...state.state.tickets };
  tickets[ticket] = { ...state.ticket(ticket), step: null, tries: 0, stoppedBy: null };
  state.change({ failures, tickets });
}

function hasPassed(pullRequest: PullRequest, state: StateFile, ticket: number): boolean {
  const { round, passedSha } = state.ticket(ticket);
  return pullRequest.state === 'open' && round === state.state.round && passedSha === pullRequest.headSha;
}

/** Deletes the unfinished work of a round, on GitHub and in the checkout. The ticket is built again. */
async function removeTicketWork(
  ticket: number,
  round: number,
  pullRequests: readonly PullRequest[],
  git: Git,
  github: GitHub,
): Promise<void> {
  const prefix = ticketBranchPrefix(ticket);
  for (const { name } of await github.findBranches(prefix)) {
    if (isWorkOf(name, ticket, round)) await removeWork(github, name, pullRequests);
  }
  for (const name of await git.workBranches(prefix)) {
    if (isWorkOf(name, ticket, round)) await git.deleteWorkBranch(name);
  }
}
