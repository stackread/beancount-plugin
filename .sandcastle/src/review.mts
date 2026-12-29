// Gate 4 of a ticket, the review: an agent with a new context runs the skill `review` in the same
// sandbox and only reports (decisions Q10, F9 and F10 of spec #514).

import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Sandbox } from '@ai-hero/sandcastle';
import { z } from 'zod';
import type { Git } from './git.mts';
import { createReviewerPrompt, type TicketInput } from './prompt.mts';
import { hasSecurityFinding, namesSecurityFinding } from './report.mts';
import { createReviewer, IDLE_SECONDS, isIdleTimeout, prepareReview, readFromSandbox } from './sandbox.mts';

const text = z.string().trim().min(1).max(4000);

const findingSchema = z.strictObject({
  severity: z.enum(['must', 'should']),
  axis: z.enum(['spec', 'standards']),
  file: text,
  /** null: the finding belongs to no line, for example a missing file. */
  line: z.number().int().min(1).nullable(),
  rule: text,
  problem: text,
  repair: text,
});
const answerSchema = z.strictObject({
  findings: z.array(findingSchema).max(200),
  /** The details stay in the answer file. They never go to GitHub. */
  securityFinding: text.nullable(),
});

export type ReviewFinding = z.infer<typeof findingSchema>;

export type Answer =
  | { readonly kind: 'findings'; readonly findings: readonly ReviewFinding[] }
  | { readonly kind: 'security' }
  /** Never "no finding". */
  | { readonly kind: 'invalid'; readonly problem: string };

const endOf = (code: string) => `</review-${code}>`;

/** The JSON text between the two marks of the answer, or null when the output has not exactly one. */
function findAnswer(output: string, code: string): string | null {
  const pieces = output.split(`<review-${code}>`);
  const [json, ...rest] = (pieces[1] ?? '').split(endOf(code));
  return pieces.length === 2 && rest.length === 1 ? json!.trim() : null;
}

/**
 * Reads the answer of the reviewer. Sandcastle checks no form in a sandbox that several runs use
 * (`output` exists only for its function `run()`, version 0.21.0). A text of the ticket cannot hold the
 * code, so a quote of it is no answer.
 */
export function readAnswer(output: string, code: string): Answer {
  const json = findAnswer(output, code);
  let value: unknown;
  try {
    value = JSON.parse(json ?? '');
  } catch {
    if (namesSecurityFinding(output)) return { kind: 'security' };
    return { kind: 'invalid', problem: 'The output has not exactly one answer in JSON between the two marks.' };
  }
  if (hasSecurityFinding(value)) return { kind: 'security' };
  const result = answerSchema.safeParse(value);
  if (!result.success) return { kind: 'invalid', problem: `The answer has a wrong form:\n${z.prettifyError(result.error)}` };
  return { kind: 'findings', findings: result.data.findings };
}

/** One finding on one line, in the format of the skill `review`. */
export const describeFinding = ({ severity, axis, file, line, rule, problem, repair }: ReviewFinding) =>
  [severity, axis, line === null ? file : `${file}:${line}`, rule, problem, repair].map((part) => part.replace(/\s+/g, ' ')).join(' | ');

export interface ReviewInput extends TicketInput {
  readonly branch: string;
  readonly base: string;
  /** The commit that passed the gates 1 to 3. */
  readonly sha: string;
  /** The folder of the answer file. */
  readonly folder: string;
}

export type ReviewResult =
  /** Only "should" findings are left. */
  | { readonly kind: 'passed'; readonly findings: readonly ReviewFinding[] }
  | { readonly kind: 'stopped'; readonly reason: string }
  | { readonly kind: 'failed'; readonly output: string };

const answerPath = (folder: string, ticket: number) => join(folder, `review-${ticket}.json`);

/** Deletes the answer file of an earlier build. */
export const removeAnswer = (folder: string, ticket: number) => rmSync(answerPath(folder, ticket), { force: true });

const NOTHING_TO_REPAIR = 'This is no defect of your work. Change nothing, and write the report file again.';

/** Gate 4: passes when the reviewer reports no "must" finding and makes no commit. */
export async function runReview(sandbox: Sandbox, git: Git, input: ReviewInput): Promise<ReviewResult> {
  const { branch, sha, folder, ticket } = input;
  // Again after the tests: their code also runs in the sandbox.
  await git.checkObjects();
  const home = await prepareReview(sandbox, sha);
  const { prompt, code } = createReviewerPrompt(input);
  let output: string;
  try {
    const options = { name: 'reviewer', maxIterations: 1, idleTimeoutSeconds: IDLE_SECONDS };
    output = (await sandbox.run({ agent: createReviewer(home), prompt, completionSignal: endOf(code), ...options })).stdout;
  } catch (error) {
    if (!isIdleTimeout(error)) throw error;
    output = '';
  }
  const path = answerPath(folder, ticket.number);
  writeFileSync(path, findAnswer(output, code) ?? output);

  const answer = readAnswer(output, code);
  if (answer.kind === 'security') return { kind: 'stopped', reason: `security finding, details in ${path}` };
  const commits = [await git.readBranch(branch), (await readFromSandbox(sandbox, 'git rev-parse HEAD')).trim()];
  if (commits.some((commit) => commit !== sha)) {
    return { kind: 'failed', output: `The reviewer changed the branch: the review was for the commit ${sha}. Check the new state.` };
  }
  if (answer.kind === 'invalid') {
    return { kind: 'failed', output: `The main file cannot read the answer of the reviewer. ${answer.problem}\n${NOTHING_TO_REPAIR}` };
  }
  const { findings } = answer;
  if (!findings.some(({ severity }) => severity === 'must')) return { kind: 'passed', findings };
  const list = findings.map((finding) => `- ${describeFinding(finding)}`).join('\n');
  return { kind: 'failed', output: `Repair each "must" finding. Repair a "should" finding when the repair is small.\n${list}` };
}
