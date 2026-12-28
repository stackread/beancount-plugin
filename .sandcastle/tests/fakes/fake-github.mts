import type { GitHub, Issue } from '../../src/github.mts';

/** A repository on GitHub in memory. */
export class FakeGitHub implements GitHub {
  readonly #issues = new Map<number, Issue>();
  readonly #subIssues = new Map<number, number[]>();

  /** Adds an issue. With `parent`, it is a sub-issue of that issue. */
  add(issue: Partial<Issue> & { readonly number: number }, parent?: number): void {
    this.#issues.set(issue.number, {
      title: `Issue ${issue.number}`,
      body: '',
      state: 'open',
      labels: [],
      isPullRequest: false,
      ...issue,
    });
    if (parent !== undefined) {
      this.#subIssues.set(parent, [...(this.#subIssues.get(parent) ?? []), issue.number]);
    }
  }

  async readIssue(number: number): Promise<Issue | null> {
    return this.#issues.get(number) ?? null;
  }

  async readSubIssues(number: number): Promise<Issue[]> {
    return (this.#subIssues.get(number) ?? []).map((child) => this.#issues.get(child)!);
  }
}
