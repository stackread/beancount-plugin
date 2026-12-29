// The lock of one spec: .sandcastle/lock-<spec-n>.json. Only one main file builds a spec at a time.
// A start deletes worktrees, so no agent of another build may work in them.

import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { RunProgram } from './program.mts';
import { Refusal } from './refusal.mts';

// The command tells a build from a later program that got the same number from the system.
const lockSchema = z.strictObject({ pid: z.number().int().positive(), command: z.string().min(1) });

/** Runs the action with the lock of the spec. Refuses when another build has it. */
export async function withLock<T>(folder: string, spec: number, run: RunProgram, action: () => Promise<T>): Promise<T> {
  const path = join(folder, `lock-${spec}.json`);
  const command = await readCommand(process.pid, run);
  if (command === null) throw new Refusal('The program "ps" does not show this process. The build needs it for its lock.');
  await removeOldLock(path, spec, run);
  try {
    writeFileSync(path, `${JSON.stringify({ pid: process.pid, command })}\n`, { flag: 'wx' });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    throw new Refusal(`Another build of spec #${spec} started at the same time.`);
  }
  try {
    return await action();
  } finally {
    rmSync(path, { force: true });
  }
}

/** Removes the lock of a build that a kill stopped. */
async function removeOldLock(path: string, spec: number, run: RunProgram): Promise<void> {
  const text = readLock(path);
  if (text === null) return;
  const lock = parse(text);
  if (lock === null) throw new Refusal(`The lock file ${path} has an unknown form. Check that no build runs, then delete it.`);
  if ((await readCommand(lock.pid, run)) === lock.command) {
    throw new Refusal(`A build of spec #${spec} runs already, with the process number ${lock.pid}.`);
  }
  // Another start can replace the old lock at this moment. So move the file first and read it again.
  const moved = path.replace(/\.json$/, `-old-${process.pid}.json`);
  try {
    renameSync(path, moved);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }
  if (readLock(moved) !== text) {
    renameSync(moved, path);
    throw new Refusal(`Another build of spec #${spec} started at the same time.`);
  }
  rmSync(moved);
}

function readLock(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

function parse(text: string): z.infer<typeof lockSchema> | null {
  try {
    return lockSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** The command of a running process, or null when there is no such process. */
async function readCommand(pid: number, run: RunProgram): Promise<string | null> {
  const { code, stdout, stderr } = await run('ps', ['-ww', '-o', 'command=', '-p', String(pid)]);
  if (code === null) throw new Refusal(`The program "ps" did not start: ${stderr.trim()}`);
  return code === 0 ? stdout.trim() || null : null;
}
