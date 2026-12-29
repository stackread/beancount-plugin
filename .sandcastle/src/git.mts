// The adapter for git. tests/fakes/fake-git.mts has the same interface.

import { existsSync, realpathSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { isWorkBranch } from './names.mts';
import { runProgram, type RunProgram } from './program.mts';

export interface Git {
  /** The branch of the checkout, or null when no branch is checked out. */
  currentBranch(): Promise<string | null>;
  /** One line of "git status" for each changed or new file. An empty list: the checkout is clean. */
  changedFiles(): Promise<string[]>;
  /** The local branches whose name starts with the prefix. */
  workBranches(prefix: string): Promise<string[]>;
  /** Deletes a local work branch of the main file, with its worktree. The commits are lost. */
  deleteWorkBranch(name: string): Promise<void>;
  /** Gets a commit from GitHub. No local ref changes. */
  fetchCommit(sha: string): Promise<void>;
  /** The newest commit of a local branch, or null when there is no such branch. */
  readBranch(name: string): Promise<string | null>;
  /** True when `head` has the commit `base` in its history. */
  contains(head: string, base: string): Promise<boolean>;
  /** The files that differ between two commits. A renamed file is one deleted and one new file. */
  readChanges(base: string, head: string): Promise<Change[]>;
  /** Stops when an object in the local .git has other content than its SHA names. git itself does not check this. */
  checkObjects(): Promise<void>;
  /** The authors, the committers and the messages of the commits that `head` has and `base` does not. */
  readCommitTexts(base: string, head: string): Promise<string>;
  /** True when the commit has a normal file at this path, not a folder or a link. */
  hasNormalFile(sha: string, path: string): Promise<boolean>;
  /** Pushes one commit to a new or older work branch of GitHub. No local ref takes part. */
  push(sha: string, branch: string): Promise<void>;
}

export interface Change {
  readonly path: string;
  readonly deleted: boolean;
}

export class GitError extends Error {
  override name = 'GitError';
}

// An agent can write into the local .git (section "Security" of spec #514). A value there can name
// a program that git starts. So each command turns off the hooks, the file monitor and the
// automatic maintenance. It also refuses a local config with one of the keys below. A ref in
// refs/replace/ or a commit graph can show other content for a commit, so each command ignores both.
const SAFE_CONFIG = {
  'core.commitGraph': 'false',
  'core.hooksPath': '/dev/null',
  'core.fsmonitor': 'false',
  'maintenance.auto': 'false',
  'gc.auto': '0',
};
const SAFE_OPTIONS = [
  '--no-replace-objects',
  ...Object.entries(SAFE_CONFIG).flatMap(([key, value]) => ['-c', `${key}=${value}`]),
];

/** The same options as variables, for the reviewer and for the commands that prepare its worktree. */
export const SAFE_VARIABLES: Record<string, string> = {
  GIT_NO_REPLACE_OBJECTS: '1',
  GIT_CONFIG_COUNT: String(Object.keys(SAFE_CONFIG).length),
  ...Object.fromEntries(
    Object.entries(SAFE_CONFIG).flatMap(([key, value], index) => [
      [`GIT_CONFIG_KEY_${index}`, key],
      [`GIT_CONFIG_VALUE_${index}`, value],
    ]),
  ),
};

// Only the login of gh (decision Q18 of spec #514). The empty value removes each other helper.
const GH_LOGIN = ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'];

// git reads these files of the local .git too. They can hide a change from a reader of a diff.
const REFUSED_FILES = ['info/attributes', 'info/grafts'];

// git prints the section and the last part of a key in lower case.
const REFUSED_KEYS = [
  /^(alias|credential|filter|gpg|hook|http|include|includeif|merge|pager|protocol|sequence|url)\./,
  // The config of a worktree does not show in the list of the checkout.
  /^extensions\.worktreeconfig$/,
  /^core\.(alternaterefscommand|askpass|attributesfile|editor|fsmonitor|gitproxy|hookspath|pager|sshcommand|worktree)$/,
  // git reads these keys also for a push to an address: the address is then the name of the remote.
  /^remote\..*:\/\/.*\./,
  /^diff\.(external|.*\.(command|textconv))$/,
  /^remote\..*\.(uploadpack|receivepack|vcs|proxy)$/,
  /^submodule\..*\.update$/,
  /^uploadpack\.packobjectshook$/,
];

export class GitCli implements Git {
  readonly #root: string;
  readonly #pushAddress: string;
  readonly #run: RunProgram;

  /**
   * pushAddress: the address of the repository on GitHub. An agent can change the address of the remote
   * "origin", so a push does not use it.
   */
  constructor(root: string, pushAddress: string, run: RunProgram = runProgram) {
    this.#root = root;
    this.#pushAddress = pushAddress;
    this.#run = run;
  }

  async currentBranch(): Promise<string | null> {
    return (await this.#git(['branch', '--show-current'])).trim() || null;
  }

  async changedFiles(): Promise<string[]> {
    const output = await this.#git(['status', '--porcelain', '--untracked-files=all']);
    return output.split('\n').filter((line) => line !== '');
  }

  async workBranches(prefix: string): Promise<string[]> {
    const output = await this.#git(['for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads/sandcastle/']);
    return output.split('\n').filter((name) => name !== '' && name.startsWith(prefix));
  }

  async deleteWorkBranch(name: string): Promise<void> {
    if (!isWorkBranch(name)) throw new GitError(`"${name}" is not a work branch. It stays.`);
    const worktrees = await this.#git(['worktree', 'list', '--porcelain', '-z']);
    // Sandcastle names the folder after the branch. The path counts too: an agent can leave another
    // branch, no branch or a rebase in the worktree.
    const folder = join(realpathSync(this.#root), '.sandcastle', 'worktrees');
    const usual = join(folder, name.replaceAll('/', '-'));
    for (const entry of worktrees.split('\0\0')) {
      const fields = entry.split('\0');
      const path = fields[0]!.replace(/^worktree /, '');
      if (path !== usual && !fields.includes(`branch refs/heads/${name}`)) continue;
      // An agent can write this path into the local .git. So delete only a folder of Sandcastle.
      if (path !== join(folder, basename(path)) || (existsSync(path) && realpathSync(path) !== path)) {
        throw new GitError(`The worktree of "${name}" is not a folder in ${folder}: ${path}. Remove it yourself.`);
      }
      // git refuses a folder whose file .git is missing or damaged, for example after a kill. So the
      // folder goes first, and git then removes only its record.
      rmSync(path, { recursive: true, force: true });
      // "force" two times: also when the worktree is locked.
      await this.#git(['worktree', 'remove', '--force', '--force', path]);
    }
    await this.#git(['branch', '-D', '--', name]);
  }

  async fetchCommit(sha: string): Promise<void> {
    await this.#git(['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', '--no-recurse-submodules', 'origin', sha]);
    await this.#git(['rev-parse', '--quiet', '--verify', `${sha}^{commit}`]);
  }

  async readBranch(name: string): Promise<string | null> {
    return (await this.#git(['for-each-ref', '--format=%(objectname)', `refs/heads/${name}`])).trim() || null;
  }

  async contains(head: string, base: string): Promise<boolean> {
    return (await this.#git(['rev-list', '--count', base, `^${head}`])).trim() === '0';
  }

  async readChanges(base: string, head: string): Promise<Change[]> {
    // The output has pairs: ":<old mode> <new mode> <old SHA> <new SHA> <letter>", path.
    const fields = (await this.#git(['diff-tree', '-r', '-z', '--raw', '--no-renames', base, head])).split('\0');
    const changes: Change[] = [];
    for (let i = 0; i + 1 < fields.length; i += 2) {
      changes.push({ path: fields[i + 1]!, deleted: fields[i]!.split(' ')[1] === '000000' });
    }
    return changes;
  }

  async checkObjects(): Promise<void> {
    await this.#refuseUnsafeConfig();
    try {
      await this.#raw(['fsck', '--full', '--no-dangling', '--no-progress']);
    } catch (error) {
      if (!(error instanceof GitError)) throw error;
      throw new GitError(`The local .git has a problem. Repair it, or make a new clone. ${error.message}`);
    }
  }

  async readCommitTexts(base: string, head: string): Promise<string> {
    return this.#git(['rev-list', '--format=%an <%ae>%n%cn <%ce>%n%B', '--no-commit-header', head, `^${base}`]);
  }

  async hasNormalFile(sha: string, path: string): Promise<boolean> {
    // The mode of a link is 120000, the mode of a folder is 040000.
    return /^100(644|755) blob /.test(await this.#git(['ls-tree', '-z', sha, '--', path]));
  }

  async push(sha: string, branch: string): Promise<void> {
    if (!isWorkBranch(branch)) throw new GitError(`"${branch}" is not a work branch. It gets no push.`);
    const options = ['--quiet', '--no-verify', '--no-follow-tags', '--no-signed', '--recurse-submodules=no'];
    await this.#git(['push', ...options, this.#pushAddress, `${sha}:refs/heads/${branch}`], GH_LOGIN);
  }

  async #git(args: readonly string[], options: readonly string[] = []): Promise<string> {
    await this.#refuseUnsafeConfig();
    return this.#raw(args, options);
  }

  async #refuseUnsafeConfig(): Promise<void> {
    for (const file of REFUSED_FILES) {
      const path = join(this.#root, '.git', file);
      if (existsSync(path)) throw new GitError(`The file ${path} can change what git shows. Read it, then remove it.`);
    }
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

  async #raw(args: readonly string[], options: readonly string[] = []): Promise<string> {
    const result = await this.#run('git', ['-C', this.#root, ...SAFE_OPTIONS, ...options, ...args]);
    if (result.code !== 0) throw new GitError(`git ${args[0]} failed: ${result.stderr.trim()}`);
    return result.stdout;
  }
}
