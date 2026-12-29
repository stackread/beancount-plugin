// The sandbox of the agents and the commands that the main file runs in it (decisions Q6, Q18 and
// Q36 of spec #514).

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { claudeCode, createSandbox, NativeSandboxUnavailableError, type Sandbox } from '@ai-hero/sandcastle';
import { seatbelt } from '@ai-hero/sandcastle/sandboxes/seatbelt';
import { SAFE_VARIABLES } from './git.mts';
import { Refusal } from './refusal.mts';

export type SandboxProvider = Parameters<typeof createSandbox>[0]['sandbox'];

export const BUILDER_MODEL = 'opus';
export const REVIEWER_MODEL = 'opus';
const TOKEN = 'CLAUDE_CODE_OAUTH_TOKEN';
const MINUTE = 60_000;
/** An agent without output for this time has a failed run. */
export const IDLE_SECONDS = 20 * 60;

// Not a boundary: another spelling of a command passes. The missing GitHub token is the boundary.
export const DENIED_TOOLS = ['WebFetch', 'WebSearch', 'Bash(git push)', 'Bash(git push *)', 'Bash(gh)', 'Bash(gh *)'];

/** Seatbelt with an open network. It exists only on macOS, so call this at the start of a build. */
export function createSeatbelt(): SandboxProvider {
  try {
    return seatbelt({ network: 'host' });
  } catch (error) {
    if (error instanceof NativeSandboxUnavailableError) throw new Refusal(error.message);
    throw error;
  }
}

/** An agent. Its transcript stays in the sandbox. The log of Sandcastle has its output. */
const createAgent = (model: string, deny: string[], env: Record<string, string> = {}) =>
  claudeCode(model, { captureSessions: false, config: { permissions: { deny } }, env });

export const createBuilder = () => createAgent(BUILDER_MODEL, DENIED_TOOLS);
/**
 * The reviewer repairs nothing, so it gets no tool for the change of a file. The tool `Bash` can still
 * change one, so gate 4 checks for a new commit. `home`: an empty home folder. The
 * builder worked in the same sandbox and can leave settings or instructions in the usual one.
 */
export const createReviewer = (home: string) =>
  createAgent(REVIEWER_MODEL, [...DENIED_TOOLS, 'Edit', 'Write', 'NotebookEdit'], cleanVariables(home));

const cleanVariables = (home: string): Record<string, string> => ({ ...SAFE_VARIABLES, HOME: home });

/** A shell command that sets the safe options of git and a new home folder for the next commands. */
export const exportVariables = (home: string) =>
  Object.entries(cleanVariables(home)).map(([name, value]) => `export ${name}=${quote(value)}`).join(' && ');

/**
 * Refuses when `.sandcastle/.env` has another variable than the token. Sandcastle gives each
 * variable of this file to the sandbox.
 */
export function checkTokenFile(folder: string): void {
  const path = join(folder, '.env');
  if (!existsSync(path)) throw new Refusal(`The file ${path} is missing. .env.example has its form.`);
  // Sandcastle splits a line in the same way (src/EnvResolver.ts of version 0.21.0). For an empty
  // value, it takes the value of the environment. This check refuses an empty value.
  const lines = readFileSync(path, 'utf8').split('\n').map((line) => line.trim());
  const pairs = lines
    .filter((line) => line !== '' && !line.startsWith('#') && line.includes('='))
    .map((line) => ({ name: line.slice(0, line.indexOf('=')).trim(), value: line.slice(line.indexOf('=') + 1).trim() }));
  // The message has no text of the file: a wrong line can hold the token itself.
  if (pairs.some(({ name }) => name !== TOKEN)) {
    throw new Refusal(`The file ${path} has another variable than ${TOKEN}. The sandbox gets only this one.`);
  }
  const value = pairs.at(-1)?.value.replace(/^(["'])(.*)\1$/, '$2');
  if (!value) throw new Refusal(`The file ${path} has no value for ${TOKEN}.`);
}

/** `security` ends with this code when it does not find the entry. */
const NOT_FOUND = 44;

/**
 * Stops when a program in the sandbox can find the login of `gh` in the Keychain (section "Security"
 * of spec #514). The command prints no password. A different exit code proves nothing, so it stops too.
 */
export async function checkKeychain(root: string, provider: SandboxProvider): Promise<void> {
  // The strategy "head" makes no worktree and no branch. No agent runs in this sandbox.
  const sandbox = await createSandbox({ cwd: root, sandbox: provider as never, branchStrategy: { type: 'head' } });
  let code: number;
  try {
    const command = 'security find-generic-password -s gh:github.com > /dev/null 2>&1';
    code = (await sandbox.exec(command, { signal: AbortSignal.timeout(MINUTE) })).exitCode;
  } finally {
    await sandbox.close();
  }
  if (code === 0) throw new Refusal('A program in the sandbox can find the login of gh in the Keychain. No agent starts.');
  if (code !== NOT_FOUND) {
    throw new Refusal(`The test of the Keychain ended with the exit code ${code}, not with ${NOT_FOUND}. No agent starts.`);
  }
}

/** True when Sandcastle ended an agent that gave no output for `IDLE_SECONDS`. */
export const isIdleTimeout = (error: unknown) => (error as { _tag?: unknown } | null)?._tag === 'AgentIdleTimeoutError';

/** Creates the worktree on a new work branch and its sandbox, and installs the packages of the UI. */
export const openSandbox = (root: string, provider: SandboxProvider, branch: string, base: string): Promise<Sandbox> =>
  createSandbox({
    cwd: root,
    sandbox: provider,
    branch,
    baseBranch: base,
    hooks: {
      sandbox: { onSandboxReady: [{ command: 'npm --prefix ui ci --no-audit --no-fund', timeoutMs: 15 * MINUTE }] },
    },
  });

export interface CommandResult {
  readonly passed: boolean;
  /** The end of the output. */
  readonly output: string;
}

const OUTPUT_LIMIT = 20_000;

/** Runs a command in the root of the worktree, in the sandbox. A command that takes too long fails. */
export async function runCommand(sandbox: Sandbox, command: string, minutes: number): Promise<CommandResult> {
  const signal = AbortSignal.timeout(minutes * MINUTE);
  try {
    const { exitCode, stdout, stderr } = await sandbox.exec(command, { signal });
    return { passed: exitCode === 0, output: `${stdout}\n${stderr}`.trim().slice(-OUTPUT_LIMIT) };
  } catch (error) {
    if (!signal.aborted) throw error;
    return { passed: false, output: `The command took longer than ${minutes} minutes.` };
  }
}

/** Runs a short command that must pass, and returns its output without a limit of this file. */
export async function readFromSandbox(sandbox: Sandbox, command: string): Promise<string> {
  const { exitCode, stdout, stderr } = await sandbox.exec(command, { signal: AbortSignal.timeout(MINUTE) });
  if (exitCode !== 0) throw new Refusal(`A command in the sandbox failed: ${command}\n${stderr.trim()}`);
  return stdout;
}

/**
 * Makes the worktree equal to the commit before a gate, and returns a new home folder. It writes each
 * file again with a new index, because the index can hide a changed file. It deletes each other file,
 * also one that git ignores. Only the packages in ui/node_modules/ stay.
 */
export async function resetWorktree(sandbox: Sandbox, sha: string): Promise<string> {
  const home = (await readFromSandbox(sandbox, 'mktemp -d')).trim();
  const commands = [
    exportVariables(home),
    // The cache where git of macOS finds its program. Sandcastle puts it into a folder of the sandbox.
    'rm -f -- "${xcrun_db:-$HOME/none}"',
    'index="$(git rev-parse --git-path index)"',
    // A program that was killed can leave the lock.
    'rm -f -- "$index" "$index.lock"',
    `git -c core.sparseCheckout=false reset --quiet --hard ${quote(sha)}`,
    'git clean --quiet -ffdx -e /ui/node_modules',
  ];
  await readFromSandbox(sandbox, commands.join(' && '));
  return home;
}

/** The value as one word of a shell command. */
export const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`;
