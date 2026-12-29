import type {
  Branch,
  Comment,
  Commit,
  CommitDetails,
  GitHub,
  Issue,
  NewIssue,
  NewPullRequest,
  PullRequest,
  Status,
} from '../../src/github.mts';

type FakePullRequest = { -readonly [key in keyof Omit<PullRequest, 'mergeSha'>]: PullRequest[key] } & {
  mergeSha?: string;
} & NewPullRequest;

/** A repository on GitHub in memory, with one commit on main. */
export class FakeGitHub implements GitHub {
  readonly #issues = new Map<number, Issue>();
  readonly #subIssues = new Map<number, number[]>();
  readonly blockers = new Map<number, number[]>();
  readonly comments = new Map<number, Comment[]>();
  /** The commits of each branch, the oldest first. */
  readonly branches = new Map<string, Commit[]>();
  /** The files of each commit. */
  readonly files = new Map<string, Record<string, string>>();
  readonly pullRequests: FakePullRequest[] = [];
  /** The author, the message and the check of the commit of a squash merge. A test can change it. */
  merge = { author: 'dev', verified: true, trailer: '' };
  readonly merges = new Map<string, CommitDetails>();
  /** Each call that changes something, for example "label 12 +ready-for-agent". */
  readonly writes: string[] = [];
  /** Runs after each change. A test can throw here, as if the program was killed. */
  onWrite: (call: string) => void = () => {};
  #lastSha = 0;
  #lastPullRequest = 100;

  constructor() {
    this.commit('main', {});
  }

  /** Adds an issue. With `parent`, it is a sub-issue of that issue. */
  add(issue: Partial<Issue> & { readonly number: number }, parent?: number): void {
    this.#issues.set(issue.number, {
      title: `Issue ${issue.number}`,
      body: '',
      state: 'open',
      status: 'Backlog',
      labels: [],
      isPullRequest: false,
      ...issue,
    });
    if (parent !== undefined) {
      this.#subIssues.set(parent, [...(this.#subIssues.get(parent) ?? []), issue.number]);
    }
  }

  change(number: number, change: Partial<Issue>): void {
    this.#issues.set(number, { ...this.issue(number), ...change });
  }

  issue(number: number): Issue {
    return this.#issues.get(number)!;
  }

  /** Adds a commit to a branch. A missing branch starts at main. */
  commit(branch: string, files: Record<string, string> = {}, verified = true): string {
    this.#lastSha += 1;
    const sha = this.#lastSha.toString(16).padStart(40, '0');
    const commits = this.branches.get(branch) ?? this.branches.get('main') ?? [];
    this.files.set(sha, { ...this.files.get(commits.at(-1)?.sha ?? ''), ...files });
    this.branches.set(branch, [...commits, { sha, verified }]);
    return sha;
  }

  /** A push of a commit to a branch. The fake knows no file of it. */
  receive(branch: string, sha: string): void {
    this.branches.set(branch, [...(this.branches.get(branch) ?? []), { sha, verified: false }]);
    this.files.set(sha, {});
    this.#wrote(`push ${branch}`);
  }

  tip(branch: string): string {
    return this.branches.get(branch)!.at(-1)!.sha;
  }

  async readIssue(number: number): Promise<Issue | null> {
    return this.#issues.get(number) ?? null;
  }

  async readSubIssues(number: number): Promise<Issue[]> {
    return (this.#subIssues.get(number) ?? []).map((child) => this.issue(child));
  }

  async readBlockers(number: number): Promise<Issue[]> {
    return (this.blockers.get(number) ?? []).map((blocker) => this.issue(blocker));
  }

  async readComments(number: number): Promise<Comment[]> {
    return this.comments.get(number) ?? [];
  }

  async addLabel(number: number, label: string): Promise<void> {
    this.change(number, { labels: [...new Set([...this.issue(number).labels, label])] });
    this.#wrote(`label ${number} +${label}`);
  }

  async removeLabel(number: number, label: string): Promise<void> {
    this.change(number, { labels: this.issue(number).labels.filter((other) => other !== label) });
    this.#wrote(`label ${number} -${label}`);
  }

  async setStatus(number: number, status: Status): Promise<void> {
    this.change(number, { status, state: 'open' });
    this.#wrote(`status ${number} ${status}`);
  }

  async readOpenIssues(label: string): Promise<Issue[]> {
    return [...this.#issues.values()].filter(({ state, labels }) => state === 'open' && labels.includes(label));
  }

  async createIssue({ title, body, label }: NewIssue): Promise<number> {
    const number = Math.max(200, ...this.#issues.keys()) + 1;
    this.add({ number, title, body, labels: [label] });
    this.#wrote(`issue ${number}: ${title}`);
    return number;
  }

  async findBranches(prefix: string): Promise<Branch[]> {
    return [...this.branches.keys()]
      .filter((name) => name.startsWith(prefix))
      .map((name) => ({ name, sha: this.tip(name) }));
  }

  async createBranch(name: string, sha: string): Promise<void> {
    if (this.branches.has(name)) throw new Error(`Reference already exists: ${name}`);
    const source = [...this.branches.values()].find((commits) => commits.at(-1)?.sha === sha);
    this.branches.set(name, [...source!]);
    this.#wrote(`branch ${name}`);
  }

  async deleteBranch(name: string): Promise<void> {
    if (!this.branches.delete(name)) return;
    for (const found of this.pullRequests) if (found.head === name && found.state === 'open') found.state = 'closed';
    this.#wrote(`delete ${name}`);
  }

  async readNewCommits(base: string, head: string): Promise<Commit[]> {
    const listOf = (sha: string) => [...this.branches.values()].find((commits) => commits.at(-1)?.sha === sha)!;
    const known = new Set(listOf(base).map(({ sha }) => sha));
    return listOf(head).filter(({ sha }) => !known.has(sha));
  }

  async readCommit(sha: string): Promise<CommitDetails> {
    return this.merges.get(sha)!;
  }

  async hasFile(path: string, sha: string): Promise<boolean> {
    return path in this.files.get(sha)!;
  }

  async createFile(branch: string, path: string, text: string, message: string): Promise<string> {
    const sha = this.commit(branch, { [path]: text });
    this.#wrote(`file ${path} on ${branch}: ${message}`);
    return sha;
  }

  async readPullRequests(base: string): Promise<PullRequest[]> {
    return this.pullRequests
      .filter((found) => found.base === base)
      .map(({ number, state, head, headSha, mergeSha = null }) => ({ number, state, head, headSha, mergeSha }));
  }

  async hasOpenPullRequest(head: string, base: string): Promise<boolean> {
    return this.pullRequests.some((found) => found.head === head && found.base === base && found.state === 'open');
  }

  async openPullRequest(pullRequest: NewPullRequest): Promise<number> {
    this.#lastPullRequest += 1;
    const number = this.#lastPullRequest;
    this.pullRequests.push({ ...pullRequest, number, state: 'open', headSha: this.tip(pullRequest.head) });
    this.#wrote(`open ${pullRequest.head} into ${pullRequest.base}`);
    return number;
  }

  async closePullRequest(number: number): Promise<void> {
    this.pullRequests.find((found) => found.number === number)!.state = 'closed';
    this.#wrote(`close ${number}`);
  }

  async squashMerge(number: number, sha: string, title: string, message: string): Promise<string> {
    const found = this.pullRequests.find((other) => other.number === number)!;
    if (found.state !== 'open' || found.headSha !== sha) throw new Error(`Pull request #${number} cannot merge.`);
    const { author, verified, trailer } = this.merge;
    const merged = this.commit(found.base, this.files.get(sha), verified);
    this.merges.set(merged, { sha: merged, verified, author, message: `${title}\n\n${message}${trailer}` });
    found.state = 'merged';
    found.mergeSha = merged;
    // The repository deletes the source branch of a merged pull request.
    this.branches.delete(found.head);
    this.#wrote(`merge ${found.head}: ${title} | ${message}`);
    return merged;
  }

  #wrote(call: string): void {
    this.writes.push(call);
    this.onWrite(call);
  }
}
