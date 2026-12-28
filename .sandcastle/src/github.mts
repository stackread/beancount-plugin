// The adapter for GitHub: the REST API through "gh api", with the login of the developer.
// tests/fakes/fake-github.mts has the same interface.

import { z } from 'zod';
import { runProgram, type RunProgram } from './program.mts';

export interface Issue {
  readonly number: number;
  readonly title: string;
  readonly body: string;
  readonly state: 'open' | 'closed';
  readonly labels: readonly string[];
  /** GitHub gives a pull request through the same address as an issue. */
  readonly isPullRequest: boolean;
}

export interface GitHub {
  /** The issue, or null when the repository has no issue with this number. */
  readIssue(number: number): Promise<Issue | null>;
  /** All sub-issues of an issue, open and closed, in the order of GitHub. */
  readSubIssues(number: number): Promise<Issue[]>;
}

export class GitHubError extends Error {
  override name = 'GitHubError';
}

const PAGE_SIZE = 100;

const issueSchema = z
  .object({
    number: z.number().int(),
    title: z.string(),
    body: z.string().nullable(),
    state: z.enum(['open', 'closed']),
    labels: z.array(z.object({ name: z.string() })),
    pull_request: z.unknown().optional(),
  })
  .transform(
    (issue): Issue => ({
      number: issue.number,
      title: issue.title,
      // The editor of GitHub writes CRLF.
      body: (issue.body ?? '').replaceAll('\r\n', '\n'),
      state: issue.state,
      labels: issue.labels.map((label) => label.name),
      isPullRequest: issue.pull_request !== undefined,
    }),
  );

export class GitHubCli implements GitHub {
  readonly #repository: string;
  readonly #run: RunProgram;

  /** repository: "owner/name". */
  constructor(repository: string, run: RunProgram = runProgram) {
    this.#repository = repository;
    this.#run = run;
  }

  async readIssue(number: number): Promise<Issue | null> {
    const path = `issues/${number}`;
    const answer = await this.#get(path);
    return answer === null ? null : parse(issueSchema, answer, path);
  }

  async readSubIssues(number: number): Promise<Issue[]> {
    const issues: Issue[] = [];
    for (let page = 1; ; page += 1) {
      const path = `issues/${number}/sub_issues?per_page=${PAGE_SIZE}&page=${page}`;
      const answer = await this.#get(path);
      if (answer === null) throw new GitHubError(`GitHub has no answer for ${path} (HTTP 404).`);
      const items = parse(z.array(issueSchema), answer, path);
      issues.push(...items);
      if (items.length < PAGE_SIZE) return issues;
    }
  }

  /** The JSON text of the answer, or null for "not found" and "deleted". */
  async #get(path: string): Promise<string | null> {
    const result = await this.#run('gh', ['api', `repos/${this.#repository}/${path}`]);
    if (result.code === 0) return result.stdout;
    // gh writes, for example, "gh: Not Found (HTTP 404)".
    if (/\(HTTP (404|410)\)/.test(result.stderr)) return null;
    throw new GitHubError(`gh api ${path} failed: ${result.stderr.trim()}`);
  }
}

function parse<T>(schema: z.ZodType<T>, text: string, path: string): T {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new GitHubError(`The answer for ${path} is not JSON.`);
  }
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new GitHubError(`The answer for ${path} has an unknown form: ${z.prettifyError(result.error)}`);
  }
  return result.data;
}
