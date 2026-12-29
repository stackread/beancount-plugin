// The gates 2 and 3 of a ticket: the protected files and the tests (decisions F2, E1 and E4 of
// spec #514). Gate 1, the report, is in src/build-ticket.mts and src/report.mts.

import type { Sandbox } from '@ai-hero/sandcastle';
import type { Change, Git } from './git.mts';
import { protectedFilesOf } from './issue-text.mts';
import { exportVariables, quote, runCommand } from './sandbox.mts';

/** A name with "/" at its end is a folder. */
export const PROTECTED = [
  '.mcp.json',
  '.sandcastle/',
  '.github/',
  'tools/check.sh',
  'tools/set_commit_author.sh',
];

/** These names are protected in each folder: an agent reads such a file as its instructions. */
export const PROTECTED_NAMES = ['.claude/', 'AGENTS.md', 'CLAUDE.md', 'CLAUDE.local.md'];

// The file system of macOS does not separate "agents.md" from "AGENTS.md". Upper case first: it makes
// "s" also from the letter "\u017f". Some file systems also ignore a character that nobody sees.
const fold = (path: string) =>
  path.replace(/\p{Default_Ignorable_Code_Point}/gu, '').normalize('NFC').toUpperCase().toLowerCase();

function isProtected(path: string): boolean {
  const name = fold(path);
  const parts = name.split('/');
  if (PROTECTED_NAMES.some((entry) => parts.includes(fold(entry).replace(/\/$/, '')))) return true;
  return PROTECTED.map(fold).some((entry) =>
    // A link or a file can also take the place of the folder.
    entry.endsWith('/') ? name.startsWith(entry) || name === entry.slice(0, -1) : name === entry,
  );
}

/** Gate 2: the protected files that the ticket changed without the permission of its text. */
export function findProtectedChanges(changes: readonly Change[], ticketBody: string): string[] {
  const allowed = new Set(protectedFilesOf(ticketBody));
  return changes.map(({ path }) => path).filter((path) => isProtected(path) && !allowed.has(path));
}

const PYTHON_TEST = /^tests\/(?:[A-Za-z0-9_-]+\/)*test_[A-Za-z0-9_]+\.py$/;
const UI_TEST = /^ui\/src\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.test\.tsx?$/;
const TEST_MINUTES = 30;

export interface Work {
  readonly base: string;
  readonly sha: string;
  readonly changes: readonly Change[];
}

/**
 * The commands of gate 3, or the problems with the names. For a change in the UI, the commands run the
 * type check and the affected tests. They also run each changed Python test file and each test file
 * that the report names.
 */
export async function selectTests(
  git: Git,
  { base, sha, changes }: Work,
  named: readonly string[],
): Promise<{ commands: string[]; problems: string[] }> {
  const changedPython = changes
    .filter(({ path, deleted }) => !deleted && /^tests\/(?:.*\/)?test_[^/]*\.py$/s.test(path))
    .map(({ path }) => path);
  const problems: string[] = [];
  const python: string[] = [];
  const ui: string[] = [];
  for (const path of new Set([...changedPython, ...named])) {
    const list = PYTHON_TEST.test(path) ? python : UI_TEST.test(path) ? ui : null;
    if (list === null) {
      problems.push(`${JSON.stringify(path)} is not the name of a test file in tests/ or in ui/src/.`);
    } else if (!(await git.hasNormalFile(sha, path))) {
      problems.push(`${path} is not a normal file in the newest commit.`);
    } else list.push(path);
  }
  const commands: string[] = [];
  const vitest = 'cd ui && npx --no-install vitest run --maxWorkers=2';
  if (changes.some(({ path }) => path.startsWith('ui/'))) {
    commands.push('cd ui && npx --no-install tsc --noEmit', `${vitest} --passWithNoTests --changed ${quote(base)}`);
  }
  if (ui.length > 0) commands.push(`${vitest} ${ui.map((path) => quote(path.slice('ui/'.length))).join(' ')}`);
  if (python.length > 0) {
    // Some test files need the group docs.
    commands.push(`uv run --project plugin --group test --group docs pytest -q ${python.map(quote).join(' ')}`);
  }
  return { commands, problems };
}

/**
 * Gate 3: runs the selected tests in the sandbox. Returns the problems, or null for a pass. `home`: the
 * new home folder of `resetWorktree`.
 */
export async function runTests(
  sandbox: Sandbox,
  git: Git,
  work: Work,
  named: readonly string[],
  home: string,
): Promise<string | null> {
  const { commands, problems } = await selectTests(git, work, named);
  if (problems.length > 0) return problems.join('\n');
  const failures: string[] = [];
  for (const command of commands) {
    const { passed, output } = await runCommand(sandbox, `${exportVariables(home)} && ${command}`, TEST_MINUTES);
    if (!passed) failures.push(`$ ${command}\n${output}`);
  }
  return failures.length > 0 ? failures.join('\n\n') : null;
}
