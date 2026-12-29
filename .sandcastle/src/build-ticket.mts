// Builds one ticket in the sandbox and checks it with the four gates (decisions Q4, Q7, Q10 and Q38 of
// spec #514). The commits stay on the local work branch.

import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Sandbox } from '@ai-hero/sandcastle';
import { findProtectedChanges, runTests, type Work } from './gates.mts';
import type { Git } from './git.mts';
import { GitHubError, type GitHub, type Issue } from './github.mts';
import { ticketBranchName } from './names.mts';
import type { PassedTicket } from './merge-ticket.mts';
import { createBuilderPrompt, type TicketInput } from './prompt.mts';
import { readReport, reportName, reportPath } from './report.mts';
import { removeAnswer, runReview } from './review.mts';
import {
  createBuilder,
  IDLE_SECONDS,
  isIdleTimeout,
  openSandbox,
  quote,
  readFromSandbox,
  resetWorktree,
  type SandboxProvider,
} from './sandbox.mts';
import { findSpecBranch } from './spec-branch.mts';
import type { StateFile } from './state-file.mts';
import { startTicket, stopTicket } from './ticket-steps.mts';

/** How often a gate gives the ticket back to the builder in one round. */
export const MAX_REPAIRS = 3;
const ITERATIONS = 3;
const COMPLETE = '<promise>COMPLETE</promise>';

export interface BuildDependencies {
  readonly git: Git;
  readonly github: GitHub;
  /** The root of the checkout. */
  readonly root: string;
  /** The folder of the state file, the report file and the answer file. */
  readonly folder: string;
  readonly developer: string;
  readonly provider: SandboxProvider;
  readonly print: (line: string) => void;
}

export type TicketResult =
  | ({ readonly kind: 'passed' } & PassedTicket)
  /** A finding of class 1. The ticket waits for the developer. */
  | { readonly kind: 'stopped'; readonly reason: string };

type Check =
  | ({ readonly kind: 'passed' } & PassedTicket)
  | { readonly kind: 'stopped'; readonly reason: string }
  /** The builder gets the output and tries again. */
  | { readonly kind: 'failed'; readonly gate: number; readonly output: string };

export async function buildTicket(
  spec: Issue,
  ticket: Issue,
  state: StateFile,
  dependencies: BuildDependencies,
): Promise<TicketResult> {
  const { git, github, root, folder, provider } = dependencies;
  const { number } = ticket;
  // The SHA comes from GitHub: an agent can change each local ref.
  const base = (await findSpecBranch(github, spec.number))?.sha;
  if (base === undefined) throw new GitHubError(`Spec #${spec.number} has no spec branch on GitHub.`);
  const branch = ticketBranchName(number, ticket.title, state.state.round);
  await startTicket(github, state, number);
  rmSync(join(folder, reportName(number)), { force: true });
  removeAnswer(folder, number);
  await git.fetchCommit(base);
  // Sandcastle continues an existing branch and ignores the base.
  if ((await git.readBranch(branch)) !== null) await git.deleteWorkBranch(branch);

  const sandbox = await openSandbox(root, provider, branch, base);
  let result: TicketResult;
  try {
    const start = await git.readBranch(branch);
    if (start !== base) throw new Error(`The branch "${branch}" starts at ${start}, not at ${base}.`);
    result = await runTries(sandbox, { spec, ticket, state, branch, base }, dependencies);
    if (result.kind === 'passed') state.changeTicket(number, { passedSha: result.sha });
  } finally {
    await sandbox.close();
  }
  // The answer of the developer resets the tries also without the key of a counter.
  if (result.kind === 'stopped') await stopTicket(github, state, number, null);
  return result;
}

interface Build {
  readonly spec: Issue;
  readonly ticket: Issue;
  readonly state: StateFile;
  readonly branch: string;
  readonly base: string;
}

async function runTries(sandbox: Sandbox, build: Build, dependencies: BuildDependencies): Promise<TicketResult> {
  const { github, print, developer } = dependencies;
  const { spec, ticket, state } = build;
  const input: TicketInput = {
    ticket,
    spec,
    ticketComments: await github.readComments(ticket.number),
    specComments: await github.readComments(spec.number),
    developer,
  };
  for (let failure: string | null = null; ; ) {
    const { tries } = state.ticket(ticket.number);
    print(`Ticket #${ticket.number}: the builder starts, try ${tries + 1} of ${MAX_REPAIRS + 1}.`);
    const check = await runTry(sandbox, input, failure, build, dependencies);
    if (check.kind !== 'failed') return check;
    print(`Ticket #${ticket.number}: gate ${check.gate} failed.`);
    if (tries >= MAX_REPAIRS) {
      return { kind: 'stopped', reason: `Gate ${check.gate} failed after ${MAX_REPAIRS} repairs:\n${check.output}` };
    }
    state.changeTicket(ticket.number, { tries: tries + 1 });
    failure = `Gate ${check.gate} failed:\n${check.output}`;
  }
}

/** One run of the builder and the gates after it. */
async function runTry(
  sandbox: Sandbox,
  input: TicketInput,
  failure: string | null,
  build: Build,
  dependencies: BuildDependencies,
): Promise<Check> {
  const { git, folder, print } = dependencies;
  const { ticket, branch, base } = build;
  const { number } = ticket;
  const file = quote(reportPath(number));
  // A report of an earlier try must not count for this one.
  await readFromSandbox(sandbox, `rm -rf -- ${file}`);

  const prompt = createBuilderPrompt({ ...input, failure });
  let signal: string | undefined;
  let error: unknown = null;
  try {
    const options = { name: 'builder', maxIterations: ITERATIONS, idleTimeoutSeconds: IDLE_SECONDS };
    signal = (await sandbox.run({ agent: createBuilder(), prompt, completionSignal: COMPLETE, ...options })).completionSignal;
  } catch (thrown) {
    error = thrown;
  }

  // The report comes through the sandbox: a link in its place cannot show a file of the developer.
  const content = await readFromSandbox(sandbox, `if [ -f ${file} ]; then cat -- ${file}; fi`);
  if (content !== '') writeFileSync(join(folder, reportName(number)), content);
  const report = readReport(content === '' ? null : content);
  if (report.kind === 'security') {
    return { kind: 'stopped', reason: `security finding, details in ${join(folder, reportName(number))}` };
  }
  if (report.kind === 'blocked') return { kind: 'stopped', reason: `The builder has a question: ${report.question}` };

  const failed = (gate: number, output: string): Check => ({ kind: 'failed', gate, output });
  if (error !== null) {
    // Another error, for example the usage limit, is no defect of the ticket: the build ends.
    if (!isIdleTimeout(error)) throw error;
    return failed(1, `The builder gave no output for ${IDLE_SECONDS / 60} minutes.`);
  }
  if (signal === undefined) return failed(1, `The builder did not write ${COMPLETE}.`);
  if (report.kind === 'invalid') return failed(1, report.problem);
  const sha = await git.readBranch(branch);
  const problem = await findOpenWork(sandbox, git, { branch, base, sha });
  if (sha === null || problem !== null) return failed(1, problem ?? '');
  print(`Ticket #${number}: gate 1 passed, the report.`);

  await git.checkObjects();
  const work: Work = { base, sha, changes: await git.readChanges(base, sha) };
  const hits = findProtectedChanges(work.changes, ticket.body);
  if (hits.length > 0) {
    return { kind: 'stopped', reason: `Gate 2: the ticket changed protected files: ${hits.map((path) => JSON.stringify(path)).join(', ')}` };
  }
  print(`Ticket #${number}: gate 2 passed, the protected files.`);

  // The builder can hide a changed file from the check of gate 1.
  const home = await resetWorktree(sandbox, sha);
  const failures = await runTests(sandbox, git, work, report.report.testFiles, home);
  if (failures !== null) return failed(3, failures);
  print(`Ticket #${number}: gate 3 passed, the tests.`);

  print(`Ticket #${number}: the reviewer starts.`);
  const review = await runReview(sandbox, git, { ...input, branch, base, sha, folder });
  if (review.kind === 'stopped') return review;
  if (review.kind === 'failed') return failed(4, review.output);
  print(`Ticket #${number}: gate 4 passed, the review.`);
  return { kind: 'passed', branch, sha, report: report.report, findings: review.findings };
}

/** The tests run on the files of the worktree. So the files must be those of the newest commit. */
async function findOpenWork(
  sandbox: Sandbox,
  git: Git,
  { branch, base, sha }: { branch: string; base: string; sha: string | null },
): Promise<string | null> {
  if (sha === null) return `The branch "${branch}" is missing.`;
  if (sha === base) return `The branch "${branch}" has no commit of the ticket.`;
  if (!(await git.contains(sha, base))) return `The branch "${branch}" does not contain its first commit ${base}.`;
  // The push publishes these commits (decision Q14 of spec #514).
  if (/claude|anthropic|^co-authored-by:/im.test(await git.readCommitTexts(base, sha))) {
    return 'A commit names an agent in its author, its committer or its message. Write the commits again without the name.';
  }
  // This command runs in the sandbox: git can start a program that a file of the worktree names.
  const head = (await readFromSandbox(sandbox, 'git symbolic-ref --quiet --short HEAD || true')).trim();
  if (head !== branch) return `The worktree is on "${head}", not on the branch "${branch}".`;
  const files = await readFromSandbox(sandbox, 'git status --porcelain --untracked-files=all');
  return files.trim() === '' ? null : `These files are not in a commit:\n${files.trimEnd()}`;
}
