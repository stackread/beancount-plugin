import type { Git } from '../../src/git.mts';

/** A checkout in memory. A new one is a clean checkout of main. */
export class FakeGit implements Git {
  branch: string | null = 'main';
  files: string[] = [];

  async currentBranch(): Promise<string | null> {
    return this.branch;
  }

  async changedFiles(): Promise<string[]> {
    return [...this.files];
  }
}
