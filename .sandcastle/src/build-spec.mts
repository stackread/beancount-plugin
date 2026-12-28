// The build of one spec. Today it reads the spec and prints what it would do (ticket #543).

import { GitError, type Git } from './git.mts';
import { GitHubError, type GitHub, type Issue } from './github.mts';
import { blockersOf, selectsSandcastle } from './issue-text.mts';

export interface Dependencies {
  readonly git: Git;
  readonly github: GitHub;
  readonly print: (line: string) => void;
  readonly printError: (line: string) => void;
}

/** The exit codes of the command. */
export const EXIT = { done: 0, refused: 1, usage: 2 } as const;

const USAGE = 'Usage: npm --prefix .sandcastle run build-spec -- <spec-n> --dry-run';
const SPEC_LABEL = 'spec';

/** A reason that the developer can repair. The command prints it without a stack. */
class Refusal extends Error {
  readonly exitCode: number;

  constructor(message: string, exitCode: number = EXIT.refused) {
    super(message);
    this.exitCode = exitCode;
  }
}

/** Runs the command with its arguments and returns the exit code. */
export async function buildSpec(args: readonly string[], dependencies: Dependencies): Promise<number> {
  try {
    const specNumber = readArguments(args);
    await checkCheckout(dependencies.git);
    const spec = await readSpec(specNumber, dependencies.github);
    for (const line of await describe(spec, dependencies.github)) dependencies.print(line);
    return EXIT.done;
  } catch (error) {
    if (error instanceof Refusal) {
      dependencies.printError(error.message);
      return error.exitCode;
    }
    if (error instanceof GitError || error instanceof GitHubError) {
      dependencies.printError(error.message);
      return EXIT.refused;
    }
    throw error;
  }
}

function readArguments(args: readonly string[]): number {
  const usage = (problem: string) => new Refusal(`${problem}\n${USAGE}`, EXIT.usage);
  const numbers = args.filter((arg) => arg !== '--dry-run');
  const [text] = numbers;
  if (text === undefined) throw usage('The number of the spec is missing.');
  if (numbers.length > 1) throw usage(`Too many arguments: ${numbers.join(' ')}`);
  if (!/^[1-9]\d{0,8}$/.test(text)) throw usage(`"${text}" is not the number of a spec.`);
  if (!args.includes('--dry-run')) throw usage('The build does not exist yet. Add --dry-run.');
  return Number(text);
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

/** The lines of the dry run: the spec, its open tickets and their blockers. */
async function describe(spec: Issue, github: GitHub): Promise<string[]> {
  const tickets = await github.readSubIssues(spec.number);
  const known = new Map(tickets.map((ticket) => [ticket.number, ticket.state as string]));
  const open = tickets.filter((ticket) => ticket.state === 'open');
  const lines = [`Spec #${spec.number}: ${spec.title}`, `Open tickets: ${open.length} of ${tickets.length}`];
  for (const ticket of open) {
    const blockers: string[] = [];
    for (const blocker of blockersOf(ticket.body)) {
      // A blocker can be an issue outside the spec.
      const state = known.get(blocker) ?? (await github.readIssue(blocker))?.state ?? 'not found';
      known.set(blocker, state);
      blockers.push(`#${blocker} (${state})`);
    }
    lines.push(
      `- #${ticket.number} ${ticket.title}`,
      `    labels: ${ticket.labels.join(', ') || 'none'}`,
      `    blocked by: ${blockers.join(', ') || 'none'}`,
    );
  }
  lines.push('Dry run: nothing was written.');
  return lines;
}
