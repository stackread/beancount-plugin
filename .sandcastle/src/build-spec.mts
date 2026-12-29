// The build of one spec. Today it makes the start of a build and brings the next ticket into the spec
// branch (ticket #546).

import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { buildTicket } from './build-ticket.mts';
import { GitError, type Git } from './git.mts';
import { GitHubError, type GitHub, type Issue } from './github.mts';
import { selectsSandcastle } from './issue-text.mts';
import { withLock } from './lock.mts';
import { mergeTicket } from './merge-ticket.mts';
import type { RunProgram } from './program.mts';
import { Refusal } from './refusal.mts';
import { checkKeychain, checkTokenFile, type SandboxProvider } from './sandbox.mts';
import { planTickets, type TicketPlan } from './select-ticket.mts';
import { startBuild, type StartDependencies } from './start.mts';
import { StateFile } from './state-file.mts';

export interface Dependencies extends StartDependencies {
  /** The root of the checkout. */
  readonly root: string;
  /** Runs "ps" for the lock. */
  readonly run: RunProgram;
  /** Creates the sandbox only at the start of a build: Seatbelt does not exist on each computer. */
  readonly createProvider: () => SandboxProvider;
  readonly print: (line: string) => void;
  readonly printError: (line: string) => void;
}

/** The exit codes of the command. */
export const EXIT = { done: 0, refused: 1, usage: 2 } as const;

const USAGE = 'Usage: npm --prefix .sandcastle run build-spec -- <spec-n> [--dry-run]';
const SPEC_LABEL = 'spec';

class UsageError extends Error {}

/** Runs the command with its arguments and returns the exit code. */
export async function buildSpec(args: readonly string[], dependencies: Dependencies): Promise<number> {
  const { folder, run } = dependencies;
  const printError = (text: string) => dependencies.printError(withoutControls(text));
  try {
    const { specNumber, dryRun } = readArguments(args);
    if (dryRun) await runDry(specNumber, dependencies);
    else await withLock(folder, specNumber, run, () => build(specNumber, dependencies));
    return EXIT.done;
  } catch (error) {
    if (error instanceof UsageError) {
      printError(`${error.message}\n${USAGE}`);
      return EXIT.usage;
    }
    if (error instanceof Refusal || error instanceof GitError || error instanceof GitHubError) {
      printError(error.message);
      return EXIT.refused;
    }
    // Each error of Sandcastle has a tag, for example "AgentError".
    if (error instanceof Error && '_tag' in error) {
      printError(`Sandcastle: ${error.message}`);
      return EXIT.refused;
    }
    throw error;
  }
}

/** A message can hold the output of a program: a control character must not reach the terminal. */
const withoutControls = (text: string) => {
  // The sequences go last: with another control character behind it, a sequence would take text with it.
  const sequencesOnly = text.replace(/[^\P{C}\n\t\u001b]/gu, '');
  return stripVTControlCharacters(sequencesOnly).replaceAll('\u001b', '');
};

async function runDry(specNumber: number, dependencies: Dependencies): Promise<void> {
  const { spec, plans } = await readPlans(specNumber, dependencies);
  for (const line of describe(spec, plans)) dependencies.print(line);
  dependencies.print('Dry run: nothing was written.');
}

async function build(specNumber: number, dependencies: Dependencies): Promise<void> {
  const { github, folder, root, print, createProvider } = dependencies;
  // The first step with the lock: after a later refusal, the coordinator must not read an old result.
  // Without the lock, the file stays: it can be the result of the other build.
  rmSync(join(folder, `result-${specNumber}.json`), { force: true });
  // Also before a start: different blockers must stop it before it writes to GitHub.
  const { spec } = await readPlans(specNumber, dependencies);
  checkTokenFile(folder);
  const provider = createProvider();
  await checkKeychain(root, provider);

  const { state, specBranch } = await startBuild(spec, dependencies);
  print(`Spec branch: ${specBranch}. Round: ${state.state.round}.`);
  const plans = await planTickets(specNumber, github, state.state.owners);
  for (const line of describe(spec, plans)) print(line);
  const next = nextOf(plans);
  if (!next) throw new Refusal('No ticket is ready for the build.');
  const result = await buildTicket(spec, next, state, { ...dependencies, provider });
  if (result.kind === 'stopped') {
    throw new Refusal(`Ticket #${next.number} stopped. ${result.reason}`);
  }
  const number = await mergeTicket(spec, next, specBranch, result, state, dependencies);
  throw new Refusal(
    `Ticket #${next.number} is in the spec branch: pull request #${number}. ` +
      'The build of the next ticket does not exist yet (ticket #547).',
  );
}

/** Checks the checkout and the spec, and reads the open tickets. It writes nothing. */
async function readPlans(specNumber: number, { git, github, folder }: Dependencies) {
  await checkCheckout(git);
  const spec = await readSpec(specNumber, github);
  const owners = StateFile.open(folder, specNumber)?.state.owners ?? {};
  return { spec, plans: await planTickets(specNumber, github, owners) };
}

const nextOf = (plans: readonly TicketPlan[]) => plans.find(({ waits }) => waits === null)?.ticket;

function readArguments(args: readonly string[]): { specNumber: number; dryRun: boolean } {
  const numbers = args.filter((arg) => arg !== '--dry-run');
  const [text] = numbers;
  if (text === undefined) throw new UsageError('The number of the spec is missing.');
  if (numbers.length > 1) throw new UsageError(`Too many arguments: ${numbers.join(' ')}`);
  if (!/^[1-9]\d{0,8}$/.test(text)) throw new UsageError(`"${text}" is not the number of a spec.`);
  return { specNumber: Number(text), dryRun: args.includes('--dry-run') };
}

/** The build starts only from a clean checkout of main (decision E5 of spec #514). */
async function checkCheckout(git: Git): Promise<void> {
  const branch = await git.currentBranch();
  if (branch !== 'main') {
    const found = branch === null ? 'No branch is checked out' : `The checkout is on "${branch}"`;
    throw new Refusal(`${found}. The build starts only from main.`);
  }
  const files = await git.changedFiles();
  if (files.length > 0) {
    throw new Refusal(['The checkout is not clean. Commit or remove these files:', ...files].join('\n'));
  }
}

async function readSpec(number: number, github: GitHub): Promise<Issue> {
  const spec = await github.readIssue(number);
  if (spec === null) throw new Refusal(`There is no issue #${number}.`);
  if (spec.isPullRequest) throw new Refusal(`#${number} is a pull request, not a spec.`);
  if (!spec.labels.includes(SPEC_LABEL)) {
    throw new Refusal(`Issue #${number} is not a spec: it has no label "${SPEC_LABEL}".`);
  }
  if (spec.state === 'closed') throw new Refusal(`Spec #${number} is closed.`);
  if (!selectsSandcastle(spec.body)) {
    throw new Refusal(`Spec #${number} has no line "Build: Sandcastle" in its section "Tickets".`);
  }
  return spec;
}

/** The spec, its open tickets with their blockers, and the next ticket. */
function describe(spec: Issue, plans: readonly TicketPlan[]): string[] {
  const lines = [`Spec #${spec.number}: ${spec.title}`, `Open tickets: ${plans.length}`];
  for (const { ticket, blockers, waits } of plans) {
    lines.push(
      `- #${ticket.number} ${ticket.title}`,
      `    status: ${ticket.status ?? 'none'}, labels: ${ticket.labels.join(', ') || 'none'}`,
      `    blocked by: ${blockers.join(', ') || 'none'}`,
      `    build: ${waits === null ? 'yes' : `no, ${waits}`}`,
    );
  }
  const next = nextOf(plans);
  lines.push(`Next ticket: ${next ? `#${next.number}` : 'none'}`);
  return lines;
}
