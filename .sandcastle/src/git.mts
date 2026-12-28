// The adapter for git. tests/fakes/fake-git.mts has the same interface.

import { runProgram, type RunProgram } from './program.mts';

export interface Git {
  /** The branch of the checkout, or null when no branch is checked out. */
  currentBranch(): Promise<string | null>;
  /** One line of "git status" for each changed or new file. An empty list: the checkout is clean. */
  changedFiles(): Promise<string[]>;
}

export class GitError extends Error {
  override name = 'GitError';
}

// An agent can write into the local .git (section "Security" of spec #514). A value there can name
// a program that git starts. So each command turns off the hooks, the file monitor and the
// automatic maintenance. It also refuses a local config with one of the keys below.
const SAFE_OPTIONS = [
  '-c', 'core.hooksPath=/dev/null',
  '-c', 'core.fsmonitor=false',
  '-c', 'maintenance.auto=false',
  '-c', 'gc.auto=0',
];

// git prints the section and the last part of a key in lower case.
const REFUSED_KEYS = [
  /^(alias|credential|filter|gpg|hook|http|include|includeif|merge|pager|protocol|sequence|url)\./,
  /^core\.(alternaterefscommand|askpass|attributesfile|editor|fsmonitor|gitproxy|hookspath|pager|sshcommand|worktree)$/,
  /^diff\.(external|.*\.(command|textconv))$/,
  /^remote\..*\.(uploadpack|receivepack|vcs|proxy)$/,
  /^submodule\..*\.update$/,
  /^uploadpack\.packobjectshook$/,
];

export class GitCli implements Git {
  readonly #root: string;
  readonly #run: RunProgram;

  constructor(root: string, run: RunProgram = runProgram) {
    this.#root = root;
    this.#run = run;
  }

  async currentBranch(): Promise<string | null> {
    return (await this.#git(['branch', '--show-current'])).trim() || null;
  }

  async changedFiles(): Promise<string[]> {
    const output = await this.#git(['status', '--porcelain', '--untracked-files=all']);
    return output.split('\n').filter((line) => line !== '');
  }

  async #git(args: readonly string[]): Promise<string> {
    await this.#refuseUnsafeConfig();
    return this.#raw(args);
  }

  async #refuseUnsafeConfig(): Promise<void> {
    // "git config" starts no program. The scope of each key tells the config of the repository
    // from the config of the developer. The output has pairs: scope, key.
    const output = await this.#raw(['config', '--list', '--show-scope', '--name-only', '-z']);
    const fields = output.split('\0');
    for (let i = 0; i + 1 < fields.length; i += 2) {
      const [scope, key] = [fields[i]!, fields[i + 1]!];
      if (scope !== 'local' && scope !== 'worktree') continue;
      if (REFUSED_KEYS.some((pattern) => pattern.test(key))) {
        throw new GitError(
          `The git config of the repository sets "${key}". This key can start a program or change a server. ` +
            `Read the value, then remove it: git config --${scope} --unset-all ${key}`,
        );
      }
    }
  }

  async #raw(args: readonly string[]): Promise<string> {
    const result = await this.#run('git', ['-C', this.#root, ...SAFE_OPTIONS, ...args]);
    if (result.code !== 0) throw new GitError(`git ${args[0]} failed: ${result.stderr.trim()}`);
    return result.stdout;
  }
}
