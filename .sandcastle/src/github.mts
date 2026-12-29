// The adapter for GitHub: the REST API through "gh api", with the login of the developer.
// tests/fakes/fake-github.mts has the same interface.

import { z } from 'zod';
import { isWorkBranch } from './names.mts';
import { runProgram, type RunProgram } from './program.mts';

export interface Issue {
  readonly number: number;
  readonly title: string;
  readonly body: string;
  readonly state: 'open' | 'closed';
  /** The name of the status, or null. The main file sets only the names of `Status`. */
  readonly status: string | null;
  readonly labels: readonly string[];
  /** GitHub gives a pull request through the same address as an issue. */
  readonly isPullRequest: boolean;
}

export type Status = 'Todo' | 'In progress' | 'In review';

export interface Comment {
  /** The login, or an empty text for a deleted account. */
  readonly author: string;
  readonly body: string;
  /** For example "2026-12-28T10:00:00Z". */
  readonly createdAt: string;
}

export interface NewIssue {
  readonly title: string;
  readonly body: string;
  readonly label: string;
}

export interface Branch {
  readonly name: string;
  readonly sha: string;
}

export interface Commit {
  readonly sha: string;
  /** GitHub shows the commit as verified. */
  readonly verified: boolean;
}

export interface CommitDetails extends Commit {
  /** The login, or an empty text when GitHub knows no account for the commit. */
  readonly author: string;
  readonly message: string;
}

export interface PullRequest {
  readonly number: number;
  readonly state: 'open' | 'closed' | 'merged';
  /** The name of the source branch. */
  readonly head: string;
  readonly headSha: string;
  /** The commit of the merge on the target branch, or null when the pull request is not merged. */
  readonly mergeSha: string | null;
}

export interface NewPullRequest {
  readonly title: string;
  readonly body: string;
  readonly head: string;
  readonly base: string;
}

/** Each text for GitHub goes through `safeText` first, except a fixed text of the main file. */
export interface GitHub {
  /** The issue, or null when the repository has no issue with this number. */
  readIssue(number: number): Promise<Issue | null>;
  /** All sub-issues, open and closed, in the order of GitHub. One of another repository is an error. */
  readSubIssues(number: number): Promise<Issue[]>;
  /** The issues that block this issue. A blocker of another repository is an error. */
  readBlockers(number: number): Promise<Issue[]>;
  readComments(number: number): Promise<Comment[]>;
  addLabel(number: number, label: string): Promise<void>;
  /** An issue without the label is no error. */
  removeLabel(number: number, label: string): Promise<void>;
  setStatus(number: number, status: Status): Promise<void>;
  readOpenIssues(label: string): Promise<Issue[]>;
  /** Returns the number. */
  createIssue(issue: NewIssue): Promise<number>;

  /** The branches whose name starts with the prefix. */
  findBranches(prefix: string): Promise<Branch[]>;
  createBranch(name: string, sha: string): Promise<void>;
  /** Deletes a work branch of the main file. A missing branch is no error. */
  deleteBranch(name: string): Promise<void>;
  /** The commits of `head` that `base` does not have. */
  readNewCommits(base: string, head: string): Promise<Commit[]>;
  readCommit(sha: string): Promise<CommitDetails>;
  /** True when the commit has the file. */
  hasFile(path: string, sha: string): Promise<boolean>;
  /** Adds a file with one commit on a branch and returns the SHA of the commit. */
  createFile(branch: string, path: string, text: string, message: string): Promise<string>;

  /** The pull requests into a branch, in each state, without those of a fork. */
  readPullRequests(base: string): Promise<PullRequest[]>;
  hasOpenPullRequest(head: string, base: string): Promise<boolean>;
  /** Returns the number. */
  openPullRequest(pullRequest: NewPullRequest): Promise<number>;
  closePullRequest(number: number): Promise<void>;
  /** Merges only when `sha` is the newest commit of the pull request. Returns the SHA of the new commit. */
  squashMerge(number: number, sha: string, title: string, message: string): Promise<string>;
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
    status: z.object({ name: z.string() }).nullish(),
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
      status: issue.status?.name ?? null,
      labels: issue.labels.map((label) => label.name),
      isPullRequest: issue.pull_request !== undefined,
    }),
  );

const shaSchema = z.string().regex(/^[0-9a-f]{40}$/);
const refSchema = z.object({ ref: z.string(), object: z.object({ sha: shaSchema }) });
const commentSchema = z.object({
  user: z.object({ login: z.string() }).nullable(),
  body: z.string().nullish(),
  created_at: z.string(),
});
const comparisonSchema = z.object({
  commits: z.array(
    z.object({ sha: shaSchema, commit: z.object({ verification: z.object({ verified: z.boolean() }).nullish() }) }),
  ),
});
const commitSchema = z.object({
  sha: shaSchema,
  author: z.object({ login: z.string().optional() }).nullable(),
  commit: z.object({ message: z.string(), verification: z.object({ verified: z.boolean() }).nullish() }),
});
const pullRequestSchema = z.object({
  number: z.number().int(),
  state: z.enum(['open', 'closed']),
  merged_at: z.string().nullable(),
  merge_commit_sha: shaSchema.nullish(),
  // The repository is null when the fork is deleted.
  head: z.object({ ref: z.string(), sha: shaSchema, repo: z.object({ full_name: z.string() }).nullable() }),
});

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

  readSubIssues(number: number): Promise<Issue[]> {
    return this.#listOwnIssues(number, 'sub_issues');
  }

  readBlockers(number: number): Promise<Issue[]> {
    return this.#listOwnIssues(number, 'dependencies/blocked_by');
  }

  /** GitHub can link an issue of another repository. Its number means another issue here. */
  async #listOwnIssues(number: number, list: string): Promise<Issue[]> {
    const path = `issues/${number}/${list}`;
    const items = await this.#list(path, z.intersection(issueSchema, z.object({ repository_url: z.string() })));
    for (const { number: linked, repository_url } of items) {
      if (!repository_url.toLowerCase().endsWith(`/repos/${this.#repository.toLowerCase()}`)) {
        throw new GitHubError(`The list ${path} has #${linked} of another repository: ${repository_url}`);
      }
    }
    return items.map(({ repository_url: _, ...issue }) => issue);
  }

  async readComments(number: number): Promise<Comment[]> {
    const comments = await this.#list(`issues/${number}/comments`, commentSchema);
    return comments.map(({ user, body, created_at }) => ({
      author: user?.login ?? '',
      body: (body ?? '').replaceAll('\r\n', '\n'),
      createdAt: created_at,
    }));
  }

  async addLabel(number: number, label: string): Promise<void> {
    await this.#write('POST', `issues/${number}/labels`, { 'labels[]': label });
  }

  async removeLabel(number: number, label: string): Promise<void> {
    await this.#write('DELETE', `issues/${number}/labels/${encodeURIComponent(label)}`, {}, /\(HTTP 404\)/);
  }

  async setStatus(number: number, status: Status): Promise<void> {
    await this.#write('PATCH', `issues/${number}`, { status });
  }

  async readOpenIssues(label: string): Promise<Issue[]> {
    const issues = await this.#list(`issues?state=open&labels=${encodeURIComponent(label)}`, issueSchema);
    return issues.filter(({ isPullRequest }) => !isPullRequest);
  }

  async createIssue({ title, body, label }: NewIssue): Promise<number> {
    const answer = await this.#write('POST', 'issues', { title, body, 'labels[]': label });
    return parse(z.object({ number: z.number().int() }), answer, 'issues').number;
  }

  async findBranches(prefix: string): Promise<Branch[]> {
    const refs = await this.#list(`git/matching-refs/heads/${prefix}`, refSchema);
    return refs.map(({ ref, object }) => ({ name: ref.replace(/^refs\/heads\//, ''), sha: object.sha }));
  }

  async createBranch(name: string, sha: string): Promise<void> {
    await this.#write('POST', 'git/refs', { ref: `refs/heads/${name}`, sha });
  }

  async deleteBranch(name: string): Promise<void> {
    if (!isWorkBranch(name)) throw new GitHubError(`"${name}" is not a work branch. It stays.`);
    await this.#write('DELETE', `git/refs/heads/${name}`, {}, /Reference does not exist|\(HTTP 404\)/);
  }

  async readNewCommits(base: string, head: string): Promise<Commit[]> {
    const commits: Commit[] = [];
    for (let page = 1; ; page += 1) {
      const path = `compare/${base}...${head}?per_page=${PAGE_SIZE}&page=${page}`;
      const items = parse(comparisonSchema, await this.#getExisting(path), path).commits;
      commits.push(...items.map(({ sha, commit }) => ({ sha, verified: commit.verification?.verified === true })));
      if (items.length < PAGE_SIZE) return commits;
    }
  }

  async readCommit(sha: string): Promise<CommitDetails> {
    const path = `commits/${sha}`;
    const { author, commit, ...found } = parse(commitSchema, await this.#getExisting(path), path);
    return {
      sha: found.sha,
      verified: commit.verification?.verified === true,
      author: author?.login ?? '',
      message: commit.message,
    };
  }

  async hasFile(path: string, sha: string): Promise<boolean> {
    return (await this.#get(`contents/${path}?ref=${sha}`)) !== null;
  }

  async createFile(branch: string, path: string, text: string, message: string): Promise<string> {
    const content = Buffer.from(text, 'utf8').toString('base64');
    const answer = await this.#write('PUT', `contents/${path}`, { branch, content, message });
    return parse(z.object({ commit: z.object({ sha: shaSchema }) }), answer, path).commit.sha;
  }

  async readPullRequests(base: string): Promise<PullRequest[]> {
    const items = await this.#list(`pulls?state=all&base=${encodeURIComponent(base)}`, pullRequestSchema);
    return items
      .filter(({ head }) => head.repo?.full_name.toLowerCase() === this.#repository.toLowerCase())
      .map(({ number, state, merged_at, merge_commit_sha, head }) => ({
        number,
        state: merged_at === null ? state : 'merged',
        head: head.ref,
        headSha: head.sha,
        // For an open pull request, GitHub gives the commit of a merge on trial.
        mergeSha: merged_at === null ? null : (merge_commit_sha ?? null),
      }));
  }

  async hasOpenPullRequest(head: string, base: string): Promise<boolean> {
    return (await this.readPullRequests(base)).some((found) => found.head === head && found.state === 'open');
  }

  async openPullRequest({ title, body, head, base }: NewPullRequest): Promise<number> {
    const answer = await this.#write('POST', 'pulls', { title, body, head, base });
    return parse(z.object({ number: z.number().int() }), answer, 'pulls').number;
  }

  async closePullRequest(number: number): Promise<void> {
    await this.#write('PATCH', `pulls/${number}`, { state: 'closed' });
  }

  async squashMerge(number: number, sha: string, title: string, message: string): Promise<string> {
    const fields = { merge_method: 'squash', sha, commit_title: title, commit_message: message };
    const path = `pulls/${number}/merge`;
    return parse(z.object({ sha: shaSchema }), await this.#write('PUT', path, fields), path).sha;
  }

  /** The items of all pages. */
  async #list<T>(path: string, schema: z.ZodType<T>): Promise<T[]> {
    const all: T[] = [];
    for (let page = 1; ; page += 1) {
      const pagePath = `${path}${path.includes('?') ? '&' : '?'}per_page=${PAGE_SIZE}&page=${page}`;
      const items = parse(z.array(schema), await this.#getExisting(pagePath), pagePath);
      all.push(...items);
      if (items.length < PAGE_SIZE) return all;
    }
  }

  async #getExisting(path: string): Promise<string> {
    const answer = await this.#get(path);
    if (answer === null) throw new GitHubError(`GitHub has no answer for ${path} (HTTP 404).`);
    return answer;
  }

  /** The JSON text of the answer, or null for "not found" and "deleted". */
  async #get(path: string): Promise<string | null> {
    const result = await this.#run('gh', ['api', `repos/${this.#repository}/${path}`]);
    if (result.code === 0) return result.stdout;
    // gh writes, for example, "gh: Not Found (HTTP 404)".
    if (/\(HTTP (404|410)\)/.test(result.stderr)) return null;
    throw new GitHubError(`gh api ${path} failed: ${result.stderr.trim()}`);
  }

  /** Changes something on GitHub. An error that matches `accepted` means: nothing was to do. */
  async #write(method: string, path: string, fields: Record<string, string>, accepted?: RegExp): Promise<string> {
    // "-f" sends the value as it is. "-F" would read a file for a value such as "@name".
    const list = Object.entries(fields).flatMap(([key, value]) => ['-f', `${key}=${value}`]);
    const result = await this.#run('gh', ['api', '-X', method, `repos/${this.#repository}/${path}`, ...list]);
    if (result.code === 0 || accepted?.test(result.stderr)) return result.stdout;
    throw new GitHubError(`gh api -X ${method} ${path} failed: ${result.stderr.trim()}`);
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
