import type { Git } from '../../src/git.mts';

/** A checkout in memory. A new one is a clean checkout of main. */
export class FakeGit implements Git {
  branch: string | null = 'main';
  files: string[] = [];
  branches: string[] = [];
  /** A test can stop the program here, see `FakeGitHub.onWrite`. */
  onWrite: (call: string) => void = () => {};

  async currentBranch(): Promise<string | null> {
    return this.branch;
  }

  async changedFiles(): Promise<string[]> {
    return [...this.files];
  }

  async workBranches(prefix: string): Promise<string[]> {
    return this.branches.filter((name) => name.startsWith(prefix));
  }

  async deleteWorkBranch(name: string): Promise<void> {
    this.branches = this.branches.filter((other) => other !== name);
    this.onWrite(`git delete ${name}`);
  }
}
