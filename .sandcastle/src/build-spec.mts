// The build of one spec. Today it makes the start of a build and names the next ticket (ticket #544).

import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { GitError, type Git } from './git.mts';
import { GitHubError, type GitHub, type Issue } from './github.mts';
import { selectsSandcastle } from './issue-text.mts';
import { Refusal } from './refusal.mts';
import { planTickets, type TicketPlan } from './select-ticket.mts';
import { startBuild, type StartDependencies } from './start.mts';
import { StateFile } from './state-file.mts';

export interface Dependencies extends StartDependencies {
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
  const { git, github, folder, print, printError } = dependencies;
  try {
    const { specNumber, dryRun } = readArguments(args);
    // First of all: after a refusal too, the coordinator must not read an old result.
    if (!dryRun) rmSync(join(folder, `result-${specNumber}.json`), { force: true });
    await checkCheckout(git);
    const spec = await readSpec(specNumber, github);
    const owners = StateFile.open(folder, specNumber)?.state.owners ?? {};
    // Also before a start: different blockers must stop it before it writes to GitHub.
    const plans = await planTickets(specNumber, github, owners);
    if (dryRun) {
      for (const line of describe(spec, plans)) print(line);
      print('Dry run: nothing was written.');
      return EXIT.done;
    }
    const { state, specBranch } = await startBuild(spec, dependencies);
    print(`Spec branch: ${specBranch}. Round: ${state.state.round}.`);
    for (const line of describe(spec, await planTickets(specNumber, github, state.state.owners))) print(line);
    throw new Refusal('The start is complete. The build of a ticket does not exist yet (ticket #545).');
  } catch (error) {
    if (error instanceof UsageError) {
      printError(`${error.message}\n${USAGE}`);
      return EXIT.usage;
    }
    if (error instanceof Refusal || error instanceof GitError || error instanceof GitHubError) {
      printError(error.message);
      return EXIT.refused;
    }
    throw error;
  }
}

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
  const next = plans.find(({ waits }) => waits === null)?.ticket;
  lines.push(`Next ticket: ${next ? `#${next.number}` : 'none'}`);
  return lines;
}
