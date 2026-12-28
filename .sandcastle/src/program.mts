// Runs a program with an argument list. No shell reads the arguments, so a character such as ";"
// or "$" in a title or in a branch name has no effect.

import { execFile } from 'node:child_process';

export interface ProgramResult {
  /** The exit code, or null when the program did not start or a signal stopped it. */
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

export type RunProgram = (program: string, args: readonly string[]) => Promise<ProgramResult>;

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

export const runProgram: RunProgram = (program, args) =>
  new Promise((done) => {
    execFile(program, [...args], { encoding: 'utf8', maxBuffer: MAX_OUTPUT_BYTES }, (error, stdout, stderr) => {
      if (!error) return done({ code: 0, stdout, stderr });
      // A program that ran has a number here. A program that did not start has a text, for
      // example "ENOENT".
      const code = typeof error.code === 'number' ? error.code : null;
      done({ code, stdout, stderr: stderr || error.message });
    });
  });
