// Brings a ticket that passed the gates into the spec branch: the push, the issues for its findings, the
// pull request and the squash merge (decisions Q14, Q25, F3 and F14 of spec #514).

import type { Git } from './git.mts';
import { GitHubError, type GitHub, type Issue } from './github.mts';
import type { Report } from './report.mts';
import { describeFinding, type ReviewFinding } from './review.mts';
import { safeText, safeTitle } from './safe-text.mts';
import type { StateFile } from './state-file.mts';
import { finishTicket, titleOf, type FinishDependencies } from './ticket-steps.mts';

export const FINDING_LABEL = 'finding';

/** GitHub takes at most 65,536 characters for a body. */
const SECTION_LIMIT = 9_000;

export interface PassedTicket {
  readonly branch: string;
  /** The commit that passed the gates. */
  readonly sha: string;
  readonly report: Report;
  /** The "should" findings of the review. */
  readonly findings: readonly ReviewFinding[];
}

/** Returns the number of the pull request. */
export async function mergeTicket(
  spec: Issue,
  ticket: Issue,
  specBranch: string,
  passed: PassedTicket,
  state: StateFile,
  dependencies: FinishDependencies & { readonly git: Git },
): Promise<number> {
  const { git, github } = dependencies;
  const { branch, sha } = passed;
  await git.push(sha, branch);
  const pushed = (await github.findBranches(branch)).find(({ name }) => name === branch)?.sha;
  if (pushed !== sha) throw new GitHubError(`The branch "${branch}" is at ${pushed ?? 'no commit'} on GitHub, not at ${sha}.`);
  // Before the pull request: a kill after this step builds the ticket again, and the search then finds
  // the issues.
  const { round } = state.state;
  const issues = await fileFindings(github, spec.number, ticket.number, round, passed.report);
  const body = describePullRequest(spec.number, ticket.number, round, passed, issues);
  const number = await github.openPullRequest({ title: titleOf(ticket), body, head: branch, base: specBranch });
  await finishTicket(dependencies, state, ticket, { number, state: 'open', head: branch, headSha: sha, mergeSha: null });
  return number;
}

interface FiledIssue {
  readonly number: number;
  readonly title: string;
}

/** Files each finding beside the ticket. An open finding with the same title is a duplicate. */
async function fileFindings(github: GitHub, spec: number, ticket: number, round: number, { findings }: Report): Promise<FiledIssue[]> {
  if (findings.length === 0) return [];
  const fold = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const known: FiledIssue[] = [...(await github.readOpenIssues(FINDING_LABEL))];
  const filed: FiledIssue[] = [];
  for (const { title: text, description } of findings) {
    const title = safeTitle(text, `Finding of ticket #${ticket}`);
    let issue = known.find((other) => fold(other.title) === fold(title));
    if (!issue) {
      const body = [
        `Machine text: finding of ticket #${ticket}, round ${round}.`,
        `## What\n\n${safeText(description, SECTION_LIMIT)}`,
        `## Found in\n\nSpec #${spec}, ticket #${ticket}.`,
      ].join('\n\n');
      issue = { number: await github.createIssue({ title, body, label: FINDING_LABEL }), title };
      known.push(issue);
    }
    if (!filed.includes(issue)) filed.push(issue);
  }
  return filed;
}

/** The body has no closing word: the ticket stays open until the spec PR is merged (decision Q32). */
function describePullRequest(
  spec: number,
  ticket: number,
  round: number,
  { report, findings }: PassedTicket,
  issues: readonly FiledIssue[],
): string {
  const section = (heading: string, items: readonly string[]) => {
    // The lines of an item stay in its list item. So a heading in it does not look like a section.
    const list = items.map((item) => `- ${item.replace(/\r\n?|\n/g, '\n  ')}`).join('\n');
    return `## ${heading}\n\n${items.length === 0 ? 'none' : safeText(list, SECTION_LIMIT)}`;
  };
  return [
    `Machine text: result of ticket #${ticket}, round ${round}. Part of spec #${spec}.`,
    section('Assumptions', report.assumptions),
    section('Open problems', report.openProblems),
    section('Checked path', [report.checkedPath]),
    section('Docs', report.changedDocs),
    section('Review findings', findings.map(describeFinding)),
    section('Findings', issues.map(({ number, title }) => `#${number} ${title}`)),
  ].join('\n\n');
}
