import type { Change, Git } from '../../src/git.mts';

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

  // A test of the build of a ticket uses a real repository with `GitCli`.
  async fetchCommit(): Promise<void> {
    throw new Error('FakeGit has no commits.');
  }

  async readBranch(): Promise<string | null> {
    throw new Error('FakeGit has no commits.');
  }

  async contains(): Promise<boolean> {
    throw new Error('FakeGit has no commits.');
  }

  async readChanges(): Promise<Change[]> {
    throw new Error('FakeGit has no commits.');
  }

  async checkObjects(): Promise<void> {
    throw new Error('FakeGit has no commits.');
  }

  async readCommitTexts(): Promise<string> {
    throw new Error('FakeGit has no commits.');
  }

  async push(): Promise<void> {
    throw new Error('FakeGit has no commits.');
  }

  /** The normal files of each commit. */
  normalFiles: string[] = [];

  async hasNormalFile(_sha: string, path: string): Promise<boolean> {
    return this.normalFiles.includes(path);
  }
}
